import crypto from 'node:crypto';
import { COMPANY_CATEGORIES, ENGINEERING_DOMAINS } from './connectCompanyCatalog.mjs';
import {
  buildFollowUpRecommendations,
  buildUserCareerProfile,
  computeAllCompanyMatches,
  evaluateCompanyForUser,
  fetchLivePublicOpportunities,
  generatePersonalizedOutreach,
  simulateCompanyFit,
} from './connectIntelligenceEngine.mjs';

function safeJson(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function logNetworkingActivity(db, userId, activityType, entityType, entityId, summary, metadata = {}) {
  try {
    db.prepare(`
      INSERT INTO networking_activities (id, user_id, activity_type, entity_type, entity_id, summary, metadata_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      `na-${crypto.randomUUID()}`,
      userId,
      activityType,
      entityType,
      entityId,
      summary,
      JSON.stringify(metadata),
      new Date().toISOString()
    );
  } catch {
    // non-fatal
  }
}

function formatCompanyRow(c) {
  return {
    id: c.id,
    slug: c.slug,
    name: c.name,
    category: c.category,
    secondaryCategories: safeJson(c.secondary_categories_json, []),
    isStartup: Boolean(c.is_startup),
    foundingYear: c.founding_year,
    fundingStage: c.funding_stage || 'Not disclosed',
    sizeBand: c.size_band,
    domains: safeJson(c.domains_json, []),
    specializations: safeJson(c.specializations_json, []),
    roleTypes: safeJson(c.role_types_json, []),
    experienceLevels: safeJson(c.experience_levels_json, []),
    requiredSkills: safeJson(c.required_skills_json, []),
    techStack: safeJson(c.tech_stack_json, []),
    location: c.location,
    country: c.country,
    workModes: safeJson(c.work_modes_json, []),
    websiteUrl: c.website_url,
    careersUrl: c.careers_url,
    description: c.description,
    productsFocus: c.products_focus,
    hiringSignalStatus: c.hiring_signal_status,
    verificationConfidence: c.verification_confidence,
    publicLeaders: safeJson(c.public_leaders_json, []),
    lastVerifiedAt: c.last_verified_at,
  };
}

function formatOpportunityRow(o) {
  return {
    id: o.id,
    companyId: o.company_id,
    userId: o.user_id,
    companyName: o.company_name,
    title: o.title,
    roleType: o.role_type,
    engineeringDomain: o.engineering_domain,
    workMode: o.work_mode,
    location: o.location,
    experienceLevel: o.experience_level,
    requiredSkills: safeJson(o.required_skills_json, []),
    eligibilityCriteria: safeJson(o.eligibility_criteria_json, []),
    description: o.description,
    sourceName: o.source_name,
    sourceUrl: o.source_url,
    verificationStatus: o.verification_status,
    isStale: Boolean(o.is_stale),
    lastVerifiedAt: o.last_verified_at,
    createdAt: o.created_at,
  };
}

function formatContactRow(r) {
  return {
    id: r.id,
    name: r.contact_name,
    role: r.role,
    company: r.organization,
    companyId: r.company_id || '',
    contactType: r.contact_type || 'mentor',
    sharedContext: r.shared_context,
    status: r.status,
    outreachNote: r.outreach_note,
    linkedinUrl: r.linkedin_url || '',
    publicProfileUrl: r.public_profile_url || '',
    verifiedEmail: r.verified_email || '',
    emailVerifiedByUser: Boolean(r.email_verified_by_user),
    sourceAttribution: r.source_attribution || 'User Added',
    lastVerifiedAt: r.last_verified_at || r.updated_at,
    updatedAt: r.updated_at,
  };
}

export async function handleConnectRoutes({ req, res, pathname, method, urlObj, db, userId, readJsonBody, sendJson }) {
  // ==================== EXISTING CONTACTS API (BACKWARD COMPATIBLE) ====================
  if (method === 'GET' && pathname === '/api/connect') {
    const rows = db.prepare('SELECT * FROM user_connections WHERE user_id = ? ORDER BY updated_at DESC').all(userId);
    return sendJson(res, 200, {
      connections: rows.map(formatContactRow),
    });
  }

  if (method === 'POST' && pathname === '/api/connect') {
    const body = await readJsonBody(req);
    const name = String(body.name || '').trim();
    const role = String(body.role || '').trim();
    const company = String(body.company || '').trim();
    if (!name || !role || !company) {
      return sendJson(res, 400, { error: 'Contact name, role, and organization are required.' });
    }
    const id = `ucon-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const verifiedEmail = String(body.verifiedEmail || '').trim();
    const emailVerifiedByUser = Boolean(body.emailVerifiedByUser && verifiedEmail);

    db.prepare(`
      INSERT INTO user_connections (
        id, user_id, contact_name, role, organization, shared_context, status, outreach_note,
        company_id, contact_type, linkedin_url, public_profile_url, email_verified_by_user,
        verified_email, source_attribution, last_verified_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      userId,
      name,
      role,
      company,
      String(body.sharedContext || ''),
      String(body.status || 'Draft Ready'),
      String(body.outreachNote || ''),
      String(body.companyId || ''),
      String(body.contactType || 'mentor'),
      String(body.linkedinUrl || ''),
      String(body.publicProfileUrl || ''),
      emailVerifiedByUser ? 1 : 0,
      verifiedEmail,
      String(body.sourceAttribution || 'User Added'),
      now,
      now
    );

    logNetworkingActivity(db, userId, 'contact_added', 'contact', id, `Added contact ${name} (${role} at ${company})`);
    return sendJson(res, 201, { id });
  }

  // ==================== PROFILE & PREFERENCES ====================
  if (method === 'GET' && pathname === '/api/connect/profile') {
    const profile = buildUserCareerProfile(db, userId);
    return sendJson(res, 200, { profile });
  }

  if (method === 'PUT' && pathname === '/api/connect/profile/preferences') {
    const body = await readJsonBody(req);
    const workModes = Array.isArray(body.preferredWorkModes) ? body.preferredWorkModes : [];
    const locations = Array.isArray(body.preferredLocations) ? body.preferredLocations : [];
    const categories = Array.isArray(body.preferredCompanyCategories) ? body.preferredCompanyCategories : [];
    const roleTypes = Array.isArray(body.targetRoleTypes) ? body.targetRoleTypes : [];

    buildUserCareerProfile(db, userId);
    db.prepare(`
      UPDATE user_career_profiles
      SET preferred_work_modes_json = ?, preferred_locations_json = ?,
          preferred_company_categories_json = ?, target_role_types_json = ?, computed_at = ?
      WHERE user_id = ?
    `).run(
      JSON.stringify(workModes),
      JSON.stringify(locations),
      JSON.stringify(categories),
      JSON.stringify(roleTypes),
      new Date().toISOString(),
      userId
    );
    return sendJson(res, 200, { ok: true, profile: buildUserCareerProfile(db, userId) });
  }

  // ==================== OVERVIEW ====================
  if (method === 'GET' && pathname === '/api/connect/overview') {
    const profile = buildUserCareerProfile(db, userId);
    const matched = computeAllCompanyMatches(db, userId, profile);
    const opportunities = db
      .prepare('SELECT * FROM opportunities WHERE user_id IS NULL OR user_id = ? ORDER BY last_verified_at DESC LIMIT 30')
      .all(userId)
      .map(formatOpportunityRow);
    const followUpInfo = buildFollowUpRecommendations(db, userId);
    const draftsCount = db.prepare('SELECT COUNT(*) AS cnt FROM outreach_drafts WHERE user_id = ?').get(userId).cnt;
    const sentHistory = db
      .prepare('SELECT * FROM outreach_history WHERE user_id = ? AND user_confirmed_sent = 1 ORDER BY sent_at DESC')
      .all(userId);
    const apps = db.prepare('SELECT * FROM connect_applications WHERE user_id = ? ORDER BY updated_at DESC').all(userId);
    const contactsCount = db.prepare('SELECT COUNT(*) AS cnt FROM user_connections WHERE user_id = ?').get(userId).cnt;

    const topMatches = matched
      .filter((m) => m.match.status !== 'dismissed')
      .slice(0, 6)
      .map(({ company, match }) => ({
        company: formatCompanyRow(company),
        match,
      }));

    const startups = matched
      .filter((m) => Boolean(m.company.is_startup) && m.match.status !== 'dismissed')
      .slice(0, 4)
      .map(({ company, match }) => ({
        company: formatCompanyRow(company),
        match,
      }));

    // Aggregate top skill gaps affecting matches
    const gapFrequency = new Map();
    for (const { match } of matched.slice(0, 12)) {
      for (const g of match.missingSkills) {
        const cur = gapFrequency.get(g.name) || {
          skillName: g.name,
          affectedCompanies: 0,
          importance: g.importance,
          roadmapRoleId: g.roadmapRoleId,
          roadmapRoleTitle: g.roadmapRoleTitle,
          roadmapModuleTitle: g.roadmapModuleTitle,
          learningResourceTitle: g.learningResourceTitle,
          estimatedHours: g.estimatedHours,
        };
        cur.affectedCompanies += 1;
        gapFrequency.set(g.name, cur);
      }
    }
    const topSkillGaps = Array.from(gapFrequency.values())
      .sort((a, b) => b.affectedCompanies - a.affectedCompanies)
      .slice(0, 5);

    const verifiedActiveOpps = opportunities.filter((o) => o.verificationStatus === 'verified_active' && !o.isStale);

    return sendJson(res, 200, {
      profile,
      stats: {
        companiesDiscovered: matched.length,
        relevantMatches: matched.filter((m) => m.match.compatibilityScore >= 50).length,
        savedCompanies: matched.filter((m) => ['saved', 'shortlisted'].includes(m.match.status)).length,
        verifiedOpportunitiesFound: verifiedActiveOpps.length,
        careerPortalsAvailable: opportunities.length,
        draftsGenerated: draftsCount,
        messagesSent: sentHistory.length,
        pendingFollowUps: followUpInfo.followUps.filter((f) => f.status === 'pending').length,
        trackedApplications: apps.length,
        contactsCount,
      },
      topMatches,
      recentStartups: startups,
      recommendedOpportunities: opportunities.slice(0, 6),
      pendingFollowUps: followUpInfo.followUps.filter((f) => f.status === 'pending').slice(0, 4),
      recentOutreach: sentHistory.slice(0, 4),
      topSkillGaps,
      categories: COMPANY_CATEGORIES,
      domains: ENGINEERING_DOMAINS,
    });
  }

  // ==================== COMPANY DISCOVERY ====================
  if (method === 'GET' && pathname === '/api/connect/companies') {
    const profile = buildUserCareerProfile(db, userId);
    const matched = computeAllCompanyMatches(db, userId, profile);
    const allOpps = db
      .prepare('SELECT company_id, verification_status, is_stale FROM opportunities WHERE user_id IS NULL OR user_id = ?')
      .all(userId);

    const oppsByCompany = new Map();
    for (const o of allOpps) {
      if (!o.company_id) continue;
      const cur = oppsByCompany.get(o.company_id) || { total: 0, verifiedActive: 0 };
      cur.total += 1;
      if (o.verification_status === 'verified_active' && !o.is_stale) cur.verifiedActive += 1;
      oppsByCompany.set(o.company_id, cur);
    }

    const q = (urlObj.searchParams.get('q') || '').trim().toLowerCase();
    const domain = urlObj.searchParams.get('domain') || '';
    const category = urlObj.searchParams.get('category') || '';
    const size = urlObj.searchParams.get('size') || '';
    const fundingStage = urlObj.searchParams.get('fundingStage') || '';
    const country = urlObj.searchParams.get('country') || '';
    const workMode = urlObj.searchParams.get('workMode') || '';
    const roleType = urlObj.searchParams.get('roleType') || '';
    const skill = (urlObj.searchParams.get('skill') || '').trim().toLowerCase();
    const hiringStatus = urlObj.searchParams.get('hiringStatus') || '';
    const sortBy = urlObj.searchParams.get('sort') || 'relevance';

    let items = matched
      .filter(({ company, match }) => {
        if (match.status === 'dismissed' && urlObj.searchParams.get('includeDismissed') !== '1') return false;
        const c = formatCompanyRow(company);
        if (q) {
          const hay = `${c.name} ${c.description} ${c.productsFocus} ${c.domains.join(' ')} ${c.specializations.join(' ')} ${c.requiredSkills.join(' ')} ${c.location}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (domain && domain !== 'All') {
          if (!c.domains.some((d) => d.toLowerCase() === domain.toLowerCase())) return false;
        }
        if (category && category !== 'All') {
          const matchesCat =
            c.category.toLowerCase() === category.toLowerCase() ||
            c.secondaryCategories.some((sc) => sc.toLowerCase() === category.toLowerCase());
          if (!matchesCat) return false;
        }
        if (size && size !== 'All' && c.sizeBand !== size) return false;
        if (fundingStage && fundingStage !== 'All') {
          if (!c.fundingStage.toLowerCase().includes(fundingStage.toLowerCase())) return false;
        }
        if (country && country !== 'All') {
          if (!c.country.toLowerCase().includes(country.toLowerCase()) && !c.location.toLowerCase().includes(country.toLowerCase())) {
            return false;
          }
        }
        if (workMode && workMode !== 'All') {
          if (!c.workModes.some((wm) => wm.toLowerCase() === workMode.toLowerCase())) return false;
        }
        if (roleType && roleType !== 'All') {
          if (!c.roleTypes.includes(roleType)) return false;
        }
        if (skill) {
          const hasSkill = [...c.requiredSkills, ...c.techStack].some((sk) => sk.toLowerCase().includes(skill));
          if (!hasSkill) return false;
        }
        if (hiringStatus && hiringStatus !== 'All') {
          const oppStats = oppsByCompany.get(c.id) || { total: 0, verifiedActive: 0 };
          if (hiringStatus === 'verified_active' && oppStats.verifiedActive === 0) return false;
          if (hiringStatus === 'careers_portal' && c.hiringSignalStatus !== 'careers_portal') return false;
          if (hiringStatus === 'speculative' && c.hiringSignalStatus !== 'speculative_outreach') return false;
        }
        return true;
      })
      .map(({ company, match }) => {
        const oppStats = oppsByCompany.get(company.id) || { total: 0, verifiedActive: 0 };
        return {
          company: formatCompanyRow(company),
          match,
          opportunitiesCount: oppStats.total,
          verifiedOpeningsCount: oppStats.verifiedActive,
        };
      });

    if (sortBy === 'skills') {
      items.sort((a, b) => b.match.demonstratedFitScore - a.match.demonstratedFitScore);
    } else if (sortBy === 'location') {
      items.sort((a, b) => a.company.location.localeCompare(b.company.location));
    } else if (sortBy === 'opportunities') {
      items.sort((a, b) => b.verifiedOpeningsCount - a.verifiedOpeningsCount || b.opportunitiesCount - a.opportunitiesCount);
    } else {
      items.sort((a, b) => b.match.compatibilityScore - a.match.compatibilityScore);
    }

    return sendJson(res, 200, {
      companies: items,
      filters: {
        categories: COMPANY_CATEGORIES,
        domains: ENGINEERING_DOMAINS,
      },
      userDomains: profile.detectedDomains,
    });
  }

  // Company Detail
  const companyDetailMatch = pathname.match(/^\/api\/connect\/companies\/([^/]+)$/);
  if (method === 'GET' && companyDetailMatch) {
    const companyId = companyDetailMatch[1];
    const companyRow = db.prepare('SELECT * FROM companies WHERE id = ?').get(companyId);
    if (!companyRow) return sendJson(res, 404, { error: 'Company not found.' });

    const profile = buildUserCareerProfile(db, userId);
    const savedRow = db
      .prepare('SELECT status FROM company_matches WHERE user_id = ? AND company_id = ?')
      .get(userId, companyId);
    const match = evaluateCompanyForUser(db, profile, companyRow, savedRow?.status || 'matched');
    const sources = db.prepare('SELECT * FROM company_sources WHERE company_id = ?').all(companyId);
    const opportunities = db
      .prepare('SELECT * FROM opportunities WHERE company_id = ? AND (user_id IS NULL OR user_id = ?) ORDER BY last_verified_at DESC')
      .all(companyId, userId)
      .map(formatOpportunityRow);
    const contacts = db
      .prepare('SELECT * FROM user_connections WHERE user_id = ? AND (company_id = ? OR LOWER(organization) = LOWER(?))')
      .all(userId, companyId, companyRow.name)
      .map(formatContactRow);

    return sendJson(res, 200, {
      company: formatCompanyRow(companyRow),
      match,
      sources: sources.map((s) => ({
        id: s.id,
        sourceName: s.source_name,
        sourceType: s.source_type,
        sourceUrl: s.source_url,
        lastVerifiedAt: s.last_verified_at,
        status: s.status,
      })),
      opportunities,
      contacts,
      profile,
    });
  }

  // Save / Shortlist / Dismiss Company
  const companyStatusMatch = pathname.match(/^\/api\/connect\/companies\/([^/]+)\/status$/);
  if (method === 'POST' && companyStatusMatch) {
    const companyId = companyStatusMatch[1];
    const body = await readJsonBody(req);
    const status = String(body.status || 'saved');
    if (!['matched', 'saved', 'shortlisted', 'dismissed'].includes(status)) {
      return sendJson(res, 400, { error: 'Invalid company status.' });
    }
    const companyRow = db.prepare('SELECT * FROM companies WHERE id = ?').get(companyId);
    if (!companyRow) return sendJson(res, 404, { error: 'Company not found.' });

    const profile = buildUserCareerProfile(db, userId);
    const existing = db.prepare('SELECT id FROM company_matches WHERE user_id = ? AND company_id = ?').get(userId, companyId);
    if (!existing) {
      computeAllCompanyMatches(db, userId, profile);
    }
    db.prepare('UPDATE company_matches SET status = ? WHERE user_id = ? AND company_id = ?').run(status, userId, companyId);

    // If shortlisted, also ensure it's tracked in connect_applications if not present
    if (status === 'shortlisted') {
      const existingApp = db
        .prepare('SELECT id FROM connect_applications WHERE user_id = ? AND company_id = ?')
        .get(userId, companyId);
      if (!existingApp) {
        const now = new Date().toISOString();
        db.prepare(`
          INSERT INTO connect_applications (
            id, user_id, company_id, company_name, role_title, opportunity_type,
            source_type, source_url, last_verified_at, status, notes, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, 'internship', ?, ?, ?, 'Shortlisted', ?, ?, ?)
        `).run(
          `capp-${crypto.randomUUID()}`,
          userId,
          companyId,
          companyRow.name,
          profile.primaryRoadmap?.targetRole || 'Engineering Role / Internship',
          companyRow.hiring_signal_status === 'speculative_outreach' ? 'speculative_outreach' : 'careers_portal',
          companyRow.careers_url || companyRow.website_url,
          companyRow.last_verified_at,
          `Shortlisted from Match Radar`,
          now,
          now
        );
      }
    }

    logNetworkingActivity(db, userId, `company_${status}`, 'company', companyId, `Marked ${companyRow.name} as ${status}`);
    return sendJson(res, 200, { ok: true, status });
  }

  // ==================== MY MATCH RADAR & PROJECT-TO-COMPANY ====================
  if (method === 'GET' && pathname === '/api/connect/radar') {
    const profile = buildUserCareerProfile(db, userId);
    const matched = computeAllCompanyMatches(db, userId, profile).filter(
      (m) => m.match.status !== 'dismissed'
    );
    const activeOppCompanyIds = new Set(
      db
        .prepare("SELECT DISTINCT company_id FROM opportunities WHERE verification_status = 'verified_active' AND is_stale = 0 AND company_id IS NOT NULL")
        .all()
        .map((r) => r.company_id)
    );

    const wrap = ({ company, match }) => ({
      company: formatCompanyRow(company),
      match,
      hasVerifiedOpening: activeOppCompanyIds.has(company.id),
    });

    const bestMatched = matched.slice(0, 8).map(wrap);
    const recentlyDiscovered = [...matched]
      .sort((a, b) => new Date(b.company.last_verified_at).getTime() - new Date(a.company.last_verified_at).getTime())
      .slice(0, 6)
      .map(wrap);
    const verifiedOpenings = matched.filter((m) => activeOppCompanyIds.has(m.company.id)).map(wrap);
    const meetsEligibility = matched.filter((m) => m.match.meetsEligibility).map(wrap);
    const hasSkillGaps = matched
      .filter((m) => m.match.missingSkills.length > 0 && m.match.compatibilityScore >= 30)
      .slice(0, 8)
      .map(wrap);
    const internshipTargets = matched
      .filter((m) => safeJson(m.company.role_types_json, []).includes('internship'))
      .slice(0, 8)
      .map(wrap);
    const collaborationTargets = matched
      .filter(
        (m) =>
          safeJson(m.company.role_types_json, []).includes('collaboration') ||
          safeJson(m.company.role_types_json, []).includes('research') ||
          Boolean(m.company.is_startup)
      )
      .slice(0, 8)
      .map(wrap);
    const savedOrShortlisted = matched
      .filter((m) => ['saved', 'shortlisted'].includes(m.match.status))
      .map(wrap);

    // Project-to-Company Matching
    const projectMatches = profile.projects.map((proj) => {
      const relevantCompanies = matched
        .filter(({ match }) => match.matchingProjects.some((mp) => mp.projectId === proj.id))
        .slice(0, 4)
        .map(({ company, match }) => {
          const mp = match.matchingProjects.find((item) => item.projectId === proj.id);
          return {
            companyId: company.id,
            companyName: company.name,
            category: company.category,
            compatibilityScore: match.compatibilityScore,
            matchedTech: mp?.matchedTech || [],
            reason: mp?.reason || '',
          };
        });
      return {
        project: proj,
        matchedCompanies: relevantCompanies,
      };
    });

    return sendJson(res, 200, {
      profile,
      buckets: {
        bestMatched,
        recentlyDiscovered,
        verifiedOpenings,
        meetsEligibility,
        hasSkillGaps,
        internshipTargets,
        collaborationTargets,
        savedOrShortlisted,
      },
      projectMatches,
    });
  }

  // ==================== STARTUP RADAR ====================
  if (method === 'GET' && pathname === '/api/connect/startups') {
    const profile = buildUserCareerProfile(db, userId);
    const matched = computeAllCompanyMatches(db, userId, profile);
    const activeOpps = db
      .prepare("SELECT company_id, title, source_url, verification_status FROM opportunities WHERE company_id IS NOT NULL AND is_stale = 0")
      .all();

    const oppsByCmp = new Map();
    for (const o of activeOpps) {
      const arr = oppsByCmp.get(o.company_id) || [];
      arr.push(o);
      oppsByCmp.set(o.company_id, arr);
    }

    const startups = matched
      .filter(({ company }) => Boolean(company.is_startup))
      .map(({ company, match }) => {
        const c = formatCompanyRow(company);
        const cmpOpps = oppsByCmp.get(c.id) || [];
        const hasVerifiedVacancy = cmpOpps.some((o) => o.verification_status === 'verified_active');
        const classification = hasVerifiedVacancy
          ? 'verified_active_vacancy'
          : c.hiringSignalStatus === 'careers_portal'
            ? 'startup_with_careers_page'
            : 'speculative_outreach_candidate';
        return {
          company: c,
          match,
          classification,
          hasVerifiedVacancy,
          opportunities: cmpOpps,
        };
      });

    return sendJson(res, 200, {
      startups,
      totalCount: startups.length,
    });
  }

  // ==================== HIRING OPPORTUNITIES & LIVE SYNC ====================
  if (method === 'GET' && pathname === '/api/connect/opportunities') {
    const profile = buildUserCareerProfile(db, userId);
    const rows = db
      .prepare('SELECT * FROM opportunities WHERE user_id IS NULL OR user_id = ? ORDER BY is_stale ASC, last_verified_at DESC')
      .all(userId);
    const companiesById = new Map(
      db.prepare('SELECT * FROM companies').all().map((c) => [c.id, formatCompanyRow(c)])
    );

    const opportunities = rows.map((row) => {
      const opp = formatOpportunityRow(row);
      const cmp = opp.companyId ? companiesById.get(opp.companyId) || null : null;
      const fit = simulateCompanyFit(db, profile, { company: cmp, opportunity: opp });
      return {
        ...opp,
        company: cmp,
        fitPreview: {
          fitScore: fit.fitScore,
          timingVerdict: fit.timingVerdict,
          matchedCount: fit.matchedSkills.length,
          missingCount: fit.missingSkills.length,
        },
      };
    });

    return sendJson(res, 200, { opportunities, profile });
  }

  if (method === 'POST' && pathname === '/api/connect/opportunities/sync') {
    const body = await readJsonBody(req);
    const syncResult = await fetchLivePublicOpportunities(db, {
      query: String(body.query || '').trim(),
    });
    logNetworkingActivity(
      db,
      userId,
      'opportunity_sync',
      'opportunities',
      'public_apis',
      `Live public job feed sync: ${syncResult.syncedCount} verified listing(s) refreshed`
    );
    return sendJson(res, 200, syncResult);
  }

  if (method === 'POST' && pathname === '/api/connect/opportunities') {
    const body = await readJsonBody(req);
    const title = String(body.title || '').trim();
    const companyName = String(body.companyName || '').trim();
    const sourceUrl = String(body.sourceUrl || '').trim();
    if (!title || !companyName || !sourceUrl) {
      return sendJson(res, 400, { error: 'Role title, company name, and official source URL are required.' });
    }
    const id = `opp-usr-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const skills = Array.isArray(body.requiredSkills)
      ? body.requiredSkills
      : String(body.requiredSkills || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    db.prepare(`
      INSERT INTO opportunities (
        id, company_id, user_id, company_name, title, role_type, engineering_domain,
        work_mode, location, experience_level, required_skills_json, eligibility_criteria_json,
        description, source_name, source_url, verification_status, is_stale, last_verified_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'verified_active', 0, ?, ?)
    `).run(
      id,
      body.companyId || null,
      userId,
      companyName,
      title,
      String(body.roleType || 'internship'),
      String(body.engineeringDomain || 'Computer Science & Software'),
      String(body.workMode || 'Hybrid'),
      String(body.location || 'India'),
      String(body.experienceLevel || 'Student / Intern'),
      JSON.stringify(skills),
      JSON.stringify(Array.isArray(body.eligibilityCriteria) ? body.eligibilityCriteria : []),
      String(body.description || ''),
      String(body.sourceName || 'User Verified Posting'),
      sourceUrl,
      now,
      now
    );
    return sendJson(res, 201, { id });
  }

  // ==================== COMPANY FIT SIMULATOR ====================
  if (method === 'POST' && pathname === '/api/connect/fit-simulator') {
    const body = await readJsonBody(req);
    const profile = buildUserCareerProfile(db, userId);
    const companyRow = body.companyId
      ? db.prepare('SELECT * FROM companies WHERE id = ?').get(body.companyId)
      : null;
    const oppRow = body.opportunityId
      ? db.prepare('SELECT * FROM opportunities WHERE id = ?').get(body.opportunityId)
      : null;

    if (!String(body.jobDescription || '').trim() && !companyRow && !oppRow) {
      return sendJson(res, 400, { error: 'Provide a job description or select a company/opportunity to simulate fit.' });
    }

    const simulation = simulateCompanyFit(db, profile, {
      jobDescription: String(body.jobDescription || ''),
      company: companyRow ? formatCompanyRow(companyRow) : null,
      opportunity: oppRow ? formatOpportunityRow(oppRow) : null,
    });

    return sendJson(res, 200, { simulation, profile });
  }

  // ==================== AI OUTREACH STUDIO ====================
  if (method === 'GET' && pathname === '/api/connect/outreach') {
    const drafts = db
      .prepare('SELECT * FROM outreach_drafts WHERE user_id = ? ORDER BY updated_at DESC')
      .all(userId)
      .map((d) => ({
        id: d.id,
        companyId: d.company_id,
        opportunityId: d.opportunity_id,
        contactId: d.contact_id,
        outreachMode: d.outreach_mode,
        goalType: d.goal_type,
        channel: d.channel,
        tone: d.tone,
        subjectLine: d.subject_line,
        bodyText: d.body_text,
        recipientName: d.recipient_name,
        recipientRole: d.recipient_role,
        recipientEmail: d.recipient_email,
        recipientVerified: Boolean(d.recipient_verified),
        aiReasoning: safeJson(d.ai_reasoning_json, []),
        evidenceUsed: safeJson(d.evidence_used_json, []),
        status: d.status,
        createdAt: d.created_at,
        updatedAt: d.updated_at,
      }));

    const history = db
      .prepare('SELECT * FROM outreach_history WHERE user_id = ? ORDER BY sent_at DESC')
      .all(userId)
      .map((h) => ({
        id: h.id,
        draftId: h.draft_id,
        companyId: h.company_id,
        companyName: h.company_name,
        contactId: h.contact_id,
        channel: h.channel,
        recipientName: h.recipient_name,
        recipientEmail: h.recipient_email,
        subjectLine: h.subject_line,
        bodySnapshot: h.body_snapshot,
        userConfirmedSent: Boolean(h.user_confirmed_sent),
        deliveryNote: h.delivery_note,
        responseStatus: h.response_status,
        sentAt: h.sent_at,
        repliedAt: h.replied_at,
        responseSummary: h.response_summary,
      }));

    return sendJson(res, 200, { drafts, history });
  }

  if (method === 'POST' && pathname === '/api/connect/outreach/generate') {
    const body = await readJsonBody(req);
    const profile = buildUserCareerProfile(db, userId);
    const companyRow = body.companyId
      ? db.prepare('SELECT * FROM companies WHERE id = ?').get(body.companyId)
      : null;
    const oppRow = body.opportunityId
      ? db.prepare('SELECT * FROM opportunities WHERE id = ?').get(body.opportunityId)
      : null;
    const contactRow = body.contactId
      ? db.prepare('SELECT * FROM user_connections WHERE id = ? AND user_id = ?').get(body.contactId, userId)
      : null;

    const generated = await generatePersonalizedOutreach({
      profile,
      company: companyRow ? formatCompanyRow(companyRow) : body.companyName ? { name: body.companyName, domains: profile.detectedDomains } : null,
      opportunity: oppRow ? formatOpportunityRow(oppRow) : null,
      contact: contactRow
        ? formatContactRow(contactRow)
        : body.recipientName
          ? { name: body.recipientName, role: body.recipientRole || '', company: companyRow?.name || body.companyName || '' }
          : null,
      mode: ['recruiter', 'founder', 'mentor'].includes(body.mode) ? body.mode : 'recruiter',
      goalType: String(body.goalType || 'internship_inquiry'),
      channel: String(body.channel || 'cold_email'),
      tone: ['professional', 'friendly', 'concise'].includes(body.tone) ? body.tone : 'professional',
      customContext: String(body.customContext || ''),
    });

    return sendJson(res, 200, { generated, profile });
  }

  if (method === 'POST' && pathname === '/api/connect/outreach/drafts') {
    const body = await readJsonBody(req);
    const bodyText = String(body.bodyText || '').trim();
    if (!bodyText) return sendJson(res, 400, { error: 'Draft message body is required.' });

    const id = `odrf-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO outreach_drafts (
        id, user_id, company_id, opportunity_id, contact_id, outreach_mode, goal_type,
        channel, tone, subject_line, body_text, recipient_name, recipient_role,
        recipient_email, recipient_verified, ai_reasoning_json, evidence_used_json,
        status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?)
    `).run(
      id,
      userId,
      body.companyId || null,
      body.opportunityId || null,
      body.contactId || null,
      String(body.outreachMode || 'recruiter'),
      String(body.goalType || 'internship_inquiry'),
      String(body.channel || 'cold_email'),
      String(body.tone || 'professional'),
      String(body.subjectLine || ''),
      bodyText,
      String(body.recipientName || ''),
      String(body.recipientRole || ''),
      String(body.recipientEmail || ''),
      body.recipientVerified ? 1 : 0,
      JSON.stringify(Array.isArray(body.aiReasoning) ? body.aiReasoning : []),
      JSON.stringify(Array.isArray(body.evidenceUsed) ? body.evidenceUsed : []),
      now,
      now
    );

    logNetworkingActivity(db, userId, 'draft_saved', 'outreach_draft', id, `Saved outreach draft for ${body.recipientName || 'target recipient'}`);
    return sendJson(res, 201, { id });
  }

  const draftPatchMatch = pathname.match(/^\/api\/connect\/outreach\/drafts\/([^/]+)$/);
  if (method === 'PATCH' && draftPatchMatch) {
    const cur = db.prepare('SELECT * FROM outreach_drafts WHERE id = ? AND user_id = ?').get(draftPatchMatch[1], userId);
    if (!cur) return sendJson(res, 404, { error: 'Draft not found.' });
    const body = await readJsonBody(req);
    db.prepare(`
      UPDATE outreach_drafts
      SET subject_line = ?, body_text = ?, recipient_name = ?, recipient_role = ?,
          recipient_email = ?, recipient_verified = ?, status = ?, updated_at = ?
      WHERE id = ? AND user_id = ?
    `).run(
      String(body.subjectLine ?? cur.subject_line),
      String(body.bodyText ?? cur.body_text),
      String(body.recipientName ?? cur.recipient_name),
      String(body.recipientRole ?? cur.recipient_role),
      String(body.recipientEmail ?? cur.recipient_email),
      body.recipientVerified !== undefined ? (body.recipientVerified ? 1 : 0) : cur.recipient_verified,
      ['draft', 'approved', 'sent_confirmed'].includes(body.status) ? body.status : cur.status,
      new Date().toISOString(),
      cur.id,
      userId
    );
    return sendJson(res, 200, { ok: true });
  }

  // STRICT APPROVAL GATE: Outreach is NEVER sent automatically; requires explicit user confirmation + recipient verification
  if (method === 'POST' && pathname === '/api/connect/outreach/confirm-sent') {
    const body = await readJsonBody(req);
    if (body.userApprovedSend !== true) {
      return sendJson(res, 400, {
        error: 'Explicit user approval is required. MERIDIAN never sends outreach automatically.',
      });
    }
    if (body.recipientVerified !== true) {
      return sendJson(res, 400, {
        error: 'Please complete the recipient verification step before logging outreach as sent.',
      });
    }
    const bodySnapshot = String(body.bodyText || '').trim();
    const recipientName = String(body.recipientName || '').trim();
    if (!bodySnapshot || !recipientName) {
      return sendJson(res, 400, { error: 'Recipient name and message body are required.' });
    }

    const now = new Date().toISOString();
    const histId = `ohist-${crypto.randomUUID()}`;
    const companyRow = body.companyId ? db.prepare('SELECT name FROM companies WHERE id = ?').get(body.companyId) : null;
    const companyName = String(body.companyName || companyRow?.name || '');

    db.prepare(`
      INSERT INTO outreach_history (
        id, user_id, draft_id, company_id, company_name, contact_id, channel,
        recipient_name, recipient_email, subject_line, body_snapshot,
        user_confirmed_sent, delivery_note, response_status, sent_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'awaiting_reply', ?)
    `).run(
      histId,
      userId,
      body.draftId || null,
      body.companyId || null,
      companyName,
      body.contactId || null,
      String(body.channel || 'cold_email'),
      recipientName,
      String(body.recipientEmail || ''),
      String(body.subjectLine || ''),
      bodySnapshot,
      String(body.deliveryNote || 'Sent manually by user via external mail/LinkedIn client'),
      now
    );

    if (body.draftId) {
      db.prepare("UPDATE outreach_drafts SET status = 'sent_confirmed', recipient_verified = 1, updated_at = ? WHERE id = ? AND user_id = ?")
        .run(now, body.draftId, userId);
    }

    // Automatically create a recommended follow-up (Day +5)
    buildFollowUpRecommendations(db, userId);
    logNetworkingActivity(
      db,
      userId,
      'outreach_sent_confirmed',
      'outreach_history',
      histId,
      `User confirmed sending outreach to ${recipientName} (${companyName || 'Direct'})`
    );

    return sendJson(res, 201, { id: histId });
  }

  const histPatchMatch = pathname.match(/^\/api\/connect\/outreach\/history\/([^/]+)$/);
  if (method === 'PATCH' && histPatchMatch) {
    const cur = db.prepare('SELECT * FROM outreach_history WHERE id = ? AND user_id = ?').get(histPatchMatch[1], userId);
    if (!cur) return sendJson(res, 404, { error: 'Outreach record not found.' });
    const body = await readJsonBody(req);
    const allowed = ['awaiting_reply', 'replied', 'interview', 'connected', 'no_response'];
    const nextStatus = allowed.includes(body.responseStatus) ? body.responseStatus : cur.response_status;
    const now = new Date().toISOString();
    const repliedAt = nextStatus !== 'awaiting_reply' && !cur.replied_at ? now : cur.replied_at;

    db.prepare(`
      UPDATE outreach_history
      SET response_status = ?, response_summary = ?, replied_at = ?
      WHERE id = ? AND user_id = ?
    `).run(nextStatus, String(body.responseSummary ?? cur.response_summary), repliedAt, cur.id, userId);

    if (nextStatus !== 'awaiting_reply') {
      db.prepare("UPDATE follow_ups SET status = 'completed', updated_at = ? WHERE outreach_history_id = ? AND user_id = ? AND status = 'pending'")
        .run(now, cur.id, userId);
      logNetworkingActivity(db, userId, `outreach_${nextStatus}`, 'outreach_history', cur.id, `Logged ${nextStatus} from ${cur.recipient_name}`);
    }
    return sendJson(res, 200, { ok: true });
  }

  // ==================== OPPORTUNITY TRACKER (11 STATUSES) ====================
  if (method === 'GET' && pathname === '/api/connect/applications') {
    const rows = db
      .prepare('SELECT * FROM connect_applications WHERE user_id = ? ORDER BY updated_at DESC')
      .all(userId);
    return sendJson(res, 200, {
      applications: rows.map((a) => ({
        id: a.id,
        companyId: a.company_id,
        opportunityId: a.opportunity_id,
        companyName: a.company_name,
        roleTitle: a.role_title,
        opportunityType: a.opportunity_type,
        sourceType: a.source_type,
        sourceUrl: a.source_url,
        lastVerifiedAt: a.last_verified_at,
        status: a.status,
        appliedDate: a.applied_date,
        jobDescription: a.job_description,
        notes: a.notes,
        responseNotes: a.response_notes,
        interviewStage: a.interview_stage,
        createdAt: a.created_at,
        updatedAt: a.updated_at,
      })),
    });
  }

  if (method === 'POST' && pathname === '/api/connect/applications') {
    const body = await readJsonBody(req);
    const companyName = String(body.companyName || '').trim();
    const roleTitle = String(body.roleTitle || '').trim();
    if (!companyName || !roleTitle) {
      return sendJson(res, 400, { error: 'Company name and role title are required.' });
    }
    const id = `capp-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const validStatuses = [
      'Discovered', 'Matched', 'Opportunity Found', 'Shortlisted', 'Outreach Drafted',
      'Contacted', 'Replied', 'Interview', 'Selected', 'Rejected', 'Closed',
    ];
    const status = validStatuses.includes(body.status) ? body.status : 'Shortlisted';
    db.prepare(`
      INSERT INTO connect_applications (
        id, user_id, company_id, opportunity_id, company_name, role_title,
        opportunity_type, source_type, source_url, last_verified_at, status,
        applied_date, job_description, notes, response_notes, interview_stage, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      userId,
      body.companyId || null,
      body.opportunityId || null,
      companyName,
      roleTitle,
      String(body.opportunityType || 'internship'),
      String(body.sourceType || 'careers_portal'),
      String(body.sourceUrl || ''),
      String(body.lastVerifiedAt || now),
      status,
      String(body.appliedDate || ''),
      String(body.jobDescription || ''),
      String(body.notes || ''),
      String(body.responseNotes || ''),
      String(body.interviewStage || ''),
      now,
      now
    );
    logNetworkingActivity(db, userId, 'application_tracked', 'connect_application', id, `Tracked ${roleTitle} at ${companyName} (${status})`);
    return sendJson(res, 201, { id });
  }

  const appPatchMatch = pathname.match(/^\/api\/connect\/applications\/([^/]+)$/);
  if (method === 'PATCH' && appPatchMatch) {
    const cur = db.prepare('SELECT * FROM connect_applications WHERE id = ? AND user_id = ?').get(appPatchMatch[1], userId);
    if (!cur) return sendJson(res, 404, { error: 'Tracked opportunity not found.' });
    const body = await readJsonBody(req);
    const validStatuses = [
      'Discovered', 'Matched', 'Opportunity Found', 'Shortlisted', 'Outreach Drafted',
      'Contacted', 'Replied', 'Interview', 'Selected', 'Rejected', 'Closed',
    ];
    const status = validStatuses.includes(body.status) ? body.status : cur.status;
    db.prepare(`
      UPDATE connect_applications
      SET status = ?, applied_date = ?, notes = ?, response_notes = ?, interview_stage = ?, job_description = ?, updated_at = ?
      WHERE id = ? AND user_id = ?
    `).run(
      status,
      String(body.appliedDate ?? cur.applied_date),
      String(body.notes ?? cur.notes),
      String(body.responseNotes ?? cur.response_notes),
      String(body.interviewStage ?? cur.interview_stage),
      String(body.jobDescription ?? cur.job_description),
      new Date().toISOString(),
      cur.id,
      userId
    );
    return sendJson(res, 200, { ok: true });
  }

  // ==================== FOLLOW-UP INTELLIGENCE ====================
  if (method === 'GET' && pathname === '/api/connect/follow-ups') {
    const data = buildFollowUpRecommendations(db, userId);
    return sendJson(res, 200, data);
  }

  const fuPatchMatch = pathname.match(/^\/api\/connect\/follow-ups\/([^/]+)$/);
  if (method === 'PATCH' && fuPatchMatch) {
    const cur = db.prepare('SELECT * FROM follow_ups WHERE id = ? AND user_id = ?').get(fuPatchMatch[1], userId);
    if (!cur) return sendJson(res, 404, { error: 'Follow-up item not found.' });
    const body = await readJsonBody(req);
    const allowed = ['pending', 'draft_ready', 'completed', 'dismissed'];
    const status = allowed.includes(body.status) ? body.status : cur.status;
    db.prepare(`
      UPDATE follow_ups
      SET status = ?, scheduled_date = ?, suggested_draft = ?, updated_at = ?
      WHERE id = ? AND user_id = ?
    `).run(
      status,
      String(body.scheduledDate ?? cur.scheduled_date),
      String(body.suggestedDraft ?? cur.suggested_draft),
      new Date().toISOString(),
      cur.id,
      userId
    );
    return sendJson(res, 200, { ok: true });
  }

  // ==================== NETWORKING ANALYTICS ====================
  if (method === 'GET' && pathname === '/api/connect/analytics') {
    const profile = buildUserCareerProfile(db, userId);
    const matches = computeAllCompanyMatches(db, userId, profile);
    const verifiedOppsCount = db
      .prepare("SELECT COUNT(*) AS cnt FROM opportunities WHERE verification_status = 'verified_active' AND is_stale = 0 AND (user_id IS NULL OR user_id = ?)")
      .get(userId).cnt;
    const drafts = db.prepare('SELECT * FROM outreach_drafts WHERE user_id = ?').all(userId);
    const history = db.prepare('SELECT * FROM outreach_history WHERE user_id = ? AND user_confirmed_sent = 1').all(userId);
    const followUps = db.prepare('SELECT * FROM follow_ups WHERE user_id = ?').all(userId);
    const apps = db.prepare('SELECT * FROM connect_applications WHERE user_id = ?').all(userId);
    const activities = db
      .prepare('SELECT * FROM networking_activities WHERE user_id = ? ORDER BY created_at DESC LIMIT 20')
      .all(userId);

    const repliesReceived = history.filter((h) => ['replied', 'interview', 'connected'].includes(h.response_status)).length;
    const successfulConnections = history.filter((h) => h.response_status === 'connected').length +
      db.prepare("SELECT COUNT(*) AS cnt FROM user_connections WHERE user_id = ? AND status = 'In Conversation'").get(userId).cnt;
    const interviews =
      history.filter((h) => h.response_status === 'interview').length +
      apps.filter((a) => ['Interview', 'Selected'].includes(a.status)).length;

    const responseRate = history.length > 0 ? Math.round((repliesReceived / history.length) * 100) : 0;

    // Weekly activity buckets (last 4 weeks)
    const nowMs = Date.now();
    const weekBuckets = [0, 1, 2, 3].map((wIdx) => {
      const start = nowMs - (wIdx + 1) * 7 * 24 * 60 * 60 * 1000;
      const end = nowMs - wIdx * 7 * 24 * 60 * 60 * 1000;
      const sent = history.filter((h) => {
        const t = new Date(h.sent_at).getTime();
        return t >= start && t < end;
      }).length;
      const replies = history.filter((h) => {
        if (!h.replied_at) return false;
        const t = new Date(h.replied_at).getTime();
        return t >= start && t < end;
      }).length;
      const draftsCreated = drafts.filter((d) => {
        const t = new Date(d.created_at).getTime();
        return t >= start && t < end;
      }).length;
      return {
        label: wIdx === 0 ? 'This Week' : `${wIdx}w ago`,
        sent,
        replies,
        draftsCreated,
      };
    }).reverse();

    return sendJson(res, 200, {
      metrics: {
        companiesDiscovered: matches.length,
        relevantCompanyMatches: matches.filter((m) => m.match.compatibilityScore >= 50).length,
        savedCompanies: matches.filter((m) => ['saved', 'shortlisted'].includes(m.match.status)).length,
        verifiedOpportunitiesFound: verifiedOppsCount,
        outreachDraftsGenerated: drafts.length,
        messagesSent: history.length, // Strict rule: drafts are NOT counted as messages sent!
        repliesReceived,
        successfulConnections,
        interviews,
        followUpsPending: followUps.filter((f) => f.status === 'pending').length,
        responseRate,
      },
      weeklyProgress: weekBuckets,
      applicationFunnel: [
        'Discovered', 'Matched', 'Opportunity Found', 'Shortlisted', 'Outreach Drafted',
        'Contacted', 'Replied', 'Interview', 'Selected', 'Rejected', 'Closed',
      ].map((st) => ({
        status: st,
        count: apps.filter((a) => a.status === st).length,
      })),
      recentActivities: activities.map((a) => ({
        id: a.id,
        activityType: a.activity_type,
        summary: a.summary,
        createdAt: a.created_at,
      })),
    });
  }

  // ==================== EXISTING CONTACT PATCH / DELETE ====================
  const connectPatch = pathname.match(/^\/api\/connect\/([^/]+)$/);
  if (method === 'PATCH' && connectPatch) {
    const body = await readJsonBody(req);
    const cur = db.prepare('SELECT * FROM user_connections WHERE id = ? AND user_id = ?').get(connectPatch[1], userId);
    if (!cur) return sendJson(res, 404, { error: 'Connection not found.' });
    const now = new Date().toISOString();
    db.prepare(`
      UPDATE user_connections
      SET status = ?, outreach_note = ?, linkedin_url = ?, public_profile_url = ?,
          verified_email = ?, email_verified_by_user = ?, contact_type = ?, updated_at = ?
      WHERE id = ? AND user_id = ?
    `).run(
      String(body.status ?? cur.status),
      String(body.outreachNote ?? cur.outreach_note),
      String(body.linkedinUrl ?? cur.linkedin_url),
      String(body.publicProfileUrl ?? cur.public_profile_url),
      String(body.verifiedEmail ?? cur.verified_email),
      body.emailVerifiedByUser !== undefined ? (body.emailVerifiedByUser ? 1 : 0) : cur.email_verified_by_user,
      String(body.contactType ?? cur.contact_type),
      now,
      cur.id,
      userId
    );
    return sendJson(res, 200, { ok: true });
  }

  if (method === 'DELETE' && connectPatch) {
    const del = db.prepare('DELETE FROM user_connections WHERE id = ? AND user_id = ?').run(connectPatch[1], userId);
    if (del.changes === 0) return sendJson(res, 404, { error: 'Connection not found.' });
    return sendJson(res, 200, { deleted: true });
  }

  return false;
}
