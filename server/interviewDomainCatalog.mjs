// Multidisciplinary Engineering AI Interview Studio Catalog
// Genuine domain-calibrated interview modes, rubrics, company simulations,
// practical numerical/design tasks, and interactive engineering whiteboard blueprints
// across CS/AI, Mechanical, Civil, Electrical (EEE), ECE, Aerospace, and Chemical Engineering.

export const EXPERIENCE_LEVELS = [
  { id: 'intern', label: 'Student / Intern', defaultDifficulty: 'Beginner' },
  { id: 'entry', label: 'Entry-Level (0–2 yrs)', defaultDifficulty: 'Intermediate' },
  { id: 'mid', label: 'Mid-Level Engineer (2–5 yrs)', defaultDifficulty: 'Advanced' },
  { id: 'senior', label: 'Senior / Lead Engineer', defaultDifficulty: 'Expert' },
];

export const INTERVIEW_MODES = [
  {
    id: 'technical',
    label: 'Technical Deep-Dive',
    description: 'First-principles engineering reasoning, trade-offs, and failure-mode analysis.',
  },
  {
    id: 'core_subjects',
    label: 'Core Engineering Subjects',
    description: 'Subject-matter mastery tailored to your selected branch and specialization.',
  },
  {
    id: 'architecture',
    label: 'System / Engineering Design',
    description: 'Software architecture for CS; structural, plant, grid, circuit, or vehicle design for core engineering.',
  },
  {
    id: 'practical',
    label: 'Practical / Coding & Calculations',
    description: 'Live sandboxed coding for CS; numerical design calculations and case studies for core branches.',
  },
  {
    id: 'project_based',
    label: 'Project-Based Defense',
    description: 'Deep defense of your flagship engineering project, validation methodology, and trade-offs.',
  },
  {
    id: 'resume_based',
    label: 'Resume-Based Interview',
    description: 'Personalized questions generated directly from your uploaded resume, tools, and projects.',
  },
  {
    id: 'company_specific',
    label: 'Company-Specific Simulation',
    description: 'Format, round style, and technical bar calibrated to target employers in your field.',
  },
  {
    id: 'behavioral',
    label: 'Behavioral & Engineering Ethics',
    description: 'STAR-structured leadership, safety pushback, and cross-functional conflict resolution.',
  },
  {
    id: 'hr',
    label: 'HR & Role Fit',
    description: 'Motivation, adaptability, field/plant/team readiness, and career trajectory.',
  },
];

export const DOMAIN_INTERVIEW_BLUEPRINTS = {
  'cat-cs-software': {
    domainId: 'cat-cs-software',
    domainName: 'Computer Science & Software / AI',
    practicalType: 'coding',
    whiteboardKind: 'Software System Architecture',
    standards: ['HTTP/2 & gRPC', 'ACID / CAP Theorem', 'OWASP Top 10', 'SLI / SLO / Error Budgets', 'OpenTelemetry'],
    coreSubjects: ['Data Structures & Algorithms', 'Operating Systems & Concurrency', 'DBMS & Storage Engines', 'Computer Networks', 'Distributed Systems', 'MLOps & Inference'],
    tools: ['Python', 'TypeScript', 'C++', 'Java', 'PostgreSQL', 'Redis', 'Kafka', 'Docker', 'Kubernetes', 'PyTorch'],
    rubricWeights: {
      technicalAccuracy: 'Algorithmic correctness, complexity bounds, concurrency safety, and data modeling',
      engineeringConcepts: 'Distributed consensus, caching, indexing, and reliability patterns',
      problemSolving: 'Bottleneck identification, failure-domain isolation, and latency/cost trade-offs',
      practicalUnderstanding: 'Testing, observability, deployment rollbacks, and production debugging',
    },
    keywords: [
      'latency', 'throughput', 'cache', 'index', 'sharding', 'partition', 'idempotent', 'queue',
      'consistency', 'acid', 'cap', 'replication', 'timeout', 'retry', 'circuit breaker', 'complexity',
      'memory', 'thread', 'lock', 'async', 'schema', 'rate limit', 'load balancer', 'observability',
    ],
    promptsByMode: {
      technical: {
        Beginner: 'Explain how a hash map handles collisions and when an O(1) average lookup degrades to O(n). Walk through a real debugging case where data structure choice impacted latency.',
        Intermediate: 'Design an idempotent payment webhook consumer handling at-least-once delivery under spikes of 5,000 events/sec without double-charging.',
        Advanced: 'Your PostgreSQL read replicas are lagging by 12 seconds during peak traffic, causing stale reads right after user mutations. Walk through concrete isolation and routing fixes.',
        Expert: 'Architect a multi-region active-active rate limiter and session store with < 25ms p99 local read latency and bounded cross-region divergence during network partitions.',
      },
      core_subjects: {
        Beginner: 'Contrast process vs thread memory layout, context-switching cost, and when deadlock occurs across four Coffman conditions.',
        Intermediate: 'Explain how a B+Tree index speeds up range queries in an RDBMS compared to a Hash index, and what write amplification trade-off it introduces.',
        Advanced: 'Walk through TCP congestion control (AIMD, slow start, fast recovery) and how head-of-line blocking differs between HTTP/1.1, HTTP/2, and QUIC.',
        Expert: 'Explain Raft leader election and log replication safety guarantees, including how split-brain is prevented under asymmetric network partitions.',
      },
      architecture: {
        Beginner: 'Design a URL shortener service handling 50M links with fast redirects and basic click analytics.',
        Intermediate: 'Design a multi-region notification dispatch pipeline supporting 2M events/minute with strict per-tenant ordering and p99 latency under 180ms.',
        Advanced: 'Architect a real-time collaborative document editing backend supporting offline edits, conflict resolution (CRDT/OT), and version snapshots.',
        Expert: 'Design a low-latency hybrid RAG & LLM inference platform with semantic caching, token-stream backpressure, PII redaction, and continuous eval gates.',
      },
      project_based: {
        Beginner: 'Walk through the data model, API endpoints, and the hardest bug you diagnosed in your primary software project.',
        Intermediate: 'Walk through the primary failure domains, database bottlenecks, and automated verification strategy of your flagship engineering project.',
        Advanced: 'If traffic on your flagship project grew 50x tomorrow, which component breaks first, how would you measure it, and what would you redesign?',
        Expert: 'Defend the architectural trade-offs, operational blast radius, and observability instrumentation of your highest-impact production system.',
      },
    },
    whiteboard: {
      title: 'Distributed System Architecture Canvas',
      prompt: 'Model the end-to-end architecture for a resilient, scalable service. Place core components, connect request/event paths, and annotate throughput/latency/failure boundaries.',
      nodePalette: [
        { type: 'client', label: 'Client / Edge', color: '#68745A' },
        { type: 'gateway', label: 'API Gateway / LB', color: '#C49D54' },
        { type: 'service', label: 'App Microservice', color: '#4F5A43' },
        { type: 'cache', label: 'Redis Cache', color: '#9A7532' },
        { type: 'queue', label: 'Kafka / Queue', color: '#8F6D42' },
        { type: 'database', label: 'Primary DB (Sharded)', color: '#3B4237' },
        { type: 'worker', label: 'Async Worker / ML', color: '#5E6853' },
        { type: 'monitor', label: 'Telemetry / DLQ', color: '#7D6A46' },
      ],
      requiredConcepts: ['gateway', 'service', 'database', 'cache', 'queue'],
      starterNodes: [
        { id: 'n1', type: 'client', label: 'Web / Mobile Client', x: 70, y: 170, spec: 'HTTPS / TLS 1.3' },
        { id: 'n2', type: 'gateway', label: 'API Gateway & Rate Limiter', x: 250, y: 170, spec: '50k RPS · Token Bucket' },
        { id: 'n3', type: 'service', label: 'Core Dispatch Service', x: 450, y: 110, spec: 'Stateless · Auto-scale' },
        { id: 'n4', type: 'database', label: 'PostgreSQL Primary', x: 650, y: 110, spec: 'ACID · Read Replicas' },
      ],
      starterEdges: [
        { id: 'e1', from: 'n1', to: 'n2', label: 'REST / gRPC' },
        { id: 'e2', from: 'n2', to: 'n3', label: 'Auth + Route' },
        { id: 'e3', from: 'n3', to: 'n4', label: 'SQL Pool' },
      ],
    },
    numericalProblems: [],
  },

  'cat-mech': {
    domainId: 'cat-mech',
    domainName: 'Mechanical Engineering',
    practicalType: 'numerical',
    whiteboardKind: 'Mechanical / Thermal / Drivetrain Schematic',
    standards: ['ASME Y14.5 GD&T', 'ASME BPVC Sec VIII', 'ISO 2768 Tolerances', 'AGMA Gear Standards', 'SAE J-Standards'],
    coreSubjects: ['Mechanics of Materials & Strength', 'Machine Design & GD&T', 'Thermodynamics & Heat Transfer', 'Fluid Mechanics & Turbomachinery', 'Manufacturing & Metallurgy', 'Vibrations & NVH'],
    tools: ['SolidWorks', 'CATIA', 'ANSYS Mechanical', 'ANSYS Fluent', 'MATLAB/Simulink', 'Creo', 'AutoCAD'],
    rubricWeights: {
      technicalAccuracy: 'Governing equilibrium, stress/strain, thermo-fluid equations, and SI unit consistency',
      engineeringConcepts: 'Factor of safety, fatigue life (S-N/Goodman), GD&T datums, and material selection',
      problemSolving: 'Boundary condition assumptions, dominant failure mode identification, and DFM trade-offs',
      practicalUnderstanding: 'Machinability, tolerances, fixture repeatability, and FEA mesh/hand-calc verification',
    },
    keywords: [
      'stress', 'strain', 'safety factor', 'fatigue', 'moment', 'torque', 'bearing', 'tolerance',
      'gd&t', 'datum', 'heat', 'convection', 'reynolds', 'efficiency', 'thermal', 'yield',
      'deflection', 'stiffness', 'dfm', 'fea', 'mesh', 'pressure', 'creep', 'nvh',
    ],
    promptsByMode: {
      technical: {
        Beginner: 'Explain the difference between yield strength, ultimate tensile strength, and endurance limit. Why do ductile shafts under cyclic bending fail below yield stress?',
        Intermediate: 'A stepped steel drive shaft transmits 45 kW at 1,440 RPM with a keyway fillet. Walk through how you check combined bending-torsion stress, stress concentration (Kt/Kf), and bearing life.',
        Advanced: 'An aluminum EV battery cold-plate shows a 14°C cell-to-cell delta during 3C fast charging. Diagnose flow maldistribution vs contact resistance and propose design changes.',
        Expert: 'Design a bolted pressure-vessel flange joint operating at 320°C and 6 MPa. Address bolt preload relaxation, gasket seating stress, thermal expansion mismatch, and ASME fatigue checks.',
      },
      core_subjects: {
        Beginner: 'State the First and Second Laws of Thermodynamics and explain why Carnot efficiency is an upper bound for a real Rankine or Brayton power cycle.',
        Intermediate: 'Contrast Von Mises distortion-energy theory with Tresca maximum shear theory for ductile materials, and explain when you select one over the other.',
        Advanced: 'Explain boundary layer separation on a curved diffuser wall, the role of adverse pressure gradients, and how Reynolds number governs transition.',
        Expert: 'Walk through modal analysis and damped forced vibration for a rotating rotor passing through its first critical speed, including balancing and bearing stiffness tuning.',
      },
      architecture: {
        Beginner: 'Design a manual bench-top press mechanism delivering 5 kN downward force from a 150 N hand input. Cover linkage leverage, pin shear, and frame rigidity.',
        Intermediate: 'Architect a compact 2-stage helical reduction gearbox (12:1 ratio, 30 kW) for an industrial conveyor—cover gear sizing, bearing arrangement, lubrication, and housing DFM.',
        Advanced: 'Design an integrated liquid-cooling thermal management loop for a dual-inverter EV powertrain covering pump curve matching, radiator sizing, and cavitation prevention.',
        Expert: 'Architect an automated high-speed pick-and-place robotic end-effector with vacuum/servo compliance, structural stiffness-to-mass optimization, and zero-backlash actuation.',
      },
      project_based: {
        Beginner: 'Walk through the CAD assembly, material choice, and primary load calculation of your flagship mechanical or fabrication project.',
        Intermediate: 'Explain how you defined boundary conditions in FEA/CFD for your project and how you validated simulation numbers with hand calculations or physical testing.',
        Advanced: 'Where could manufacturing tolerances or assembly stack-up break your project design in mass production, and how did your GD&T callouts prevent it?',
        Expert: 'Defend the structural margins, thermal/NVH mitigation, and BOM cost-reduction trade-offs across EVT/DVT iterations of your flagship mechanical system.',
      },
    },
    whiteboard: {
      title: 'Mechanical & Thermo-Fluid System Canvas',
      prompt: 'Construct the mechanical powertrain or thermal loop schematic. Connect force/torque or fluid/heat paths and annotate key ratings (kW, RPM, bar, °C, Safety Factor).',
      nodePalette: [
        { type: 'motor', label: 'Prime Mover / Motor', color: '#68745A' },
        { type: 'gearbox', label: 'Gearbox / Transmission', color: '#C49D54' },
        { type: 'shaft', label: 'Shaft & Bearings', color: '#4F5A43' },
        { type: 'hx', label: 'Heat Exchanger / Radiator', color: '#9A7532' },
        { type: 'pump', label: 'Pump / Compressor', color: '#8F6D42' },
        { type: 'valve', label: 'Control Valve / PRV', color: '#7D6A46' },
        { type: 'load', label: 'Structural Load / Frame', color: '#3B4237' },
        { type: 'sensor', label: 'Temp / Torque Sensor', color: '#5E6853' },
      ],
      requiredConcepts: ['motor', 'shaft', 'load'],
      starterNodes: [
        { id: 'm1', type: 'motor', label: 'Electric Drive Motor', x: 80, y: 170, spec: '45 kW @ 1500 RPM' },
        { id: 'm2', type: 'gearbox', label: 'Helical Reducer (6:1)', x: 280, y: 170, spec: 'AGMA Q9 · Oil Splash' },
        { id: 'm3', type: 'shaft', label: 'Output Shaft + Tapered Bearings', x: 490, y: 170, spec: '4140 Steel · FoS 2.2' },
        { id: 'm4', type: 'load', label: 'Driven Drum / Frame', x: 690, y: 170, spec: '1720 N·m Peak' },
      ],
      starterEdges: [
        { id: 'me1', from: 'm1', to: 'm2', label: '286 N·m Input' },
        { id: 'me2', from: 'm2', to: 'm3', label: 'Torque × 6' },
        { id: 'me3', from: 'm3', to: 'm4', label: 'Coupled Load' },
      ],
    },
    numericalProblems: [
      {
        id: 'num-mech-shaft',
        title: 'Solid Circular Shaft Torque & Shear Stress Check',
        difficulty: 'Intermediate',
        topic: 'Mechanics of Materials & Machine Design',
        statement:
          'A solid steel shaft transmits 31.416 kW at 1,500 RPM (take π = 3.1416). Using an allowable shear stress of 50 MPa, calculate the minimum required shaft diameter in millimeters (mm) based purely on torsional shear stress: τ_max = (16·T) / (π·d³).',
        givens: [
          'Power P = 31.416 kW = 31,416 W',
          'Speed N = 1,500 RPM (ω = 2πN/60 = 157.08 rad/s)',
          'Allowable shear stress τ_allow = 50 MPa = 50 N/mm²',
          'Use π = 3.1416',
        ],
        unit: 'mm',
        expectedValue: 27.32,
        tolerance: 0.6,
        formulaHint: 'T = P / ω = 200 N·m = 200,000 N·mm; d = ((16·T) / (π·τ_allow))^(1/3)',
        expectedConcepts: ['torque', 'polar moment', 'torsion', 'safety factor', 'stress concentration'],
        solutionSteps:
          '1. Angular speed ω = 2π(1500)/60 = 157.08 rad/s.\n2. Torque T = 31,416 / 157.08 = 200 N·m = 200,000 N·mm.\n3. d³ = (16 × 200,000) / (π × 50) = 20,371.8 mm³.\n4. d = (20,371.8)^(1/3) ≈ 27.31 mm (typically rounded up to 28 or 30 mm standard shaft size with keyway derating).',
      },
      {
        id: 'num-mech-hx',
        title: 'Counter-Flow Heat Exchanger LMTD & Required Area',
        difficulty: 'Advanced',
        topic: 'Heat Transfer & Thermal Design',
        statement:
          'Hot process oil (Cp = 2.0 kJ/kg·K, mass flow = 1.5 kg/s) enters a counter-flow heat exchanger at 140°C and exits at 80°C. Cooling water enters at 20°C and exits at 60°C. With an overall heat transfer coefficient U = 400 W/m²·K, calculate the required heat transfer surface area in m².',
        givens: [
          'Hot stream: m_h = 1.5 kg/s, Cp = 2,000 J/kg·K, T_h,in = 140°C, T_h,out = 80°C',
          'Cold stream: T_c,in = 20°C, T_c,out = 60°C (counter-flow)',
          'Overall heat transfer coefficient U = 400 W/m²·K',
        ],
        unit: 'm²',
        expectedValue: 6.50,
        tolerance: 0.25,
        formulaHint: 'Q = m_h · Cp · ΔT_h; ΔT1 = 140-60 = 80 K, ΔT2 = 80-20 = 60 K; LMTD = (ΔT1-ΔT2)/ln(ΔT1/ΔT2); A = Q/(U·LMTD)',
        expectedConcepts: ['energy balance', 'lmtd', 'counter-flow', 'fouling factor', 'overall heat transfer'],
        solutionSteps:
          '1. Heat duty Q = 1.5 × 2000 × (140 - 80) = 180,000 W (180 kW).\n2. Counter-flow terminals: ΔT1 = 140 - 60 = 80°C, ΔT2 = 80 - 20 = 60°C.\n3. LMTD = (80 - 60) / ln(80/60) = 20 / 0.28768 = 69.52 K.\n4. Area A = 180,000 / (400 × 69.52) = 6.47 m².',
      },
    ],
  },

  'cat-civil': {
    domainId: 'cat-civil',
    domainName: 'Civil Engineering',
    practicalType: 'numerical',
    whiteboardKind: 'Structural Load Path & Infrastructure Layout',
    standards: ['IS 456:2000 / ACI 318', 'IS 1893 Seismic', 'Eurocode 2 / 3', 'AASHTO LRFD', 'ISO 19650 BIM'],
    coreSubjects: ['Structural Analysis & RCC/Steel', 'Geotechnical & Foundations', 'Fluid Hydraulics & Hydrology', 'Transportation & Pavements', 'Construction Planning & QS', 'Surveying & Concrete Tech'],
    tools: ['ETABS', 'STAAD.Pro', 'AutoCAD', 'Revit', 'SAP2000', 'PLAXIS', 'Primavera P6', 'Navisworks'],
    rubricWeights: {
      technicalAccuracy: 'Load combinations, bending/shear equilibrium, bearing capacity, and code compliance',
      engineeringConcepts: 'Ductility detailing, serviceability (deflection/crack width), effective stress, and drainage',
      problemSolving: 'Load path tracing, settlement/liquefaction mitigation, and constructability trade-offs',
      practicalUnderstanding: 'Bar bending schedules, concrete curing/slump QA, site safety, and BOQ estimation',
    },
    keywords: [
      'bending moment', 'shear', 'deflection', 'load combination', 'bearing capacity', 'settlement',
      'reinforcement', 'stirrups', 'development length', 'ductility', 'seismic', 'water cement',
      'slump', 'pile', 'retaining', 'hydraulic', 'critical path', 'boq', 'is 456', 'aci',
    ],
    promptsByMode: {
      technical: {
        Beginner: 'Explain why doubly reinforced beams or singly reinforced under-reinforced sections are preferred over over-reinforced sections in RCC design.',
        Intermediate: 'A 6 m simply supported RCC beam shows excessive mid-span cracking under service load. Walk through how you separate flexural, shear, and shrinkage cracks and remediate.',
        Advanced: 'Design a foundation strategy for a 14-story building over 8 m of soft saturated clay underlain by dense sand, addressing consolidation settlement and liquefaction risk.',
        Expert: 'Walk through strong-column weak-beam seismic capacity design for a multi-story SMRF frame under IS 1893 / ACI 318, including soft-story prevention and joint shear.',
      },
      core_subjects: {
        Beginner: 'Explain Terzaghi’s effective stress principle and why pore-water pressure build-up reduces shear strength in saturated granular soils.',
        Intermediate: 'Contrast Limit State Design with Working Stress Method for concrete structures, including partial safety factors for concrete and steel.',
        Advanced: 'Explain how you determine active vs passive earth pressure on a cantilevered retaining wall with surcharge and a high water table.',
        Expert: 'Discuss rigid vs flexible highway pavement failure mechanisms (fatigue cracking vs rutting) and how CBR, resilient modulus, and ESAL drive thickness design.',
      },
      architecture: {
        Beginner: 'Lay out the complete gravity load path from slab → secondary/primary beams → columns → isolated footing → bearing stratum for a 2-story commercial bay.',
        Intermediate: 'Design the structural framing and lateral load-resisting system (shear walls + moment frames) for an asymmetrical 10-story building minimizing torsional irregularity.',
        Advanced: 'Design a stormwater drainage and retention basin system for a 25-hectare urban site using Rational Method runoff, IDF curves, and hydraulic grade checks.',
        Expert: 'Plan a 4D/5D BIM & Primavera P6 execution sequence for an urban metro viaduct crossing an active arterial corridor without structural traffic disruption.',
      },
      project_based: {
        Beginner: 'Walk through the structural/geotechnical drawings, mix design, and primary calculation you performed in your civil engineering project.',
        Intermediate: 'How did you model load combinations in ETABS/STAAD.Pro for your project, and what manual static equilibrium checks verified the software output?',
        Advanced: 'Describe a clash, constructability bottleneck, or soil surprise in your project and how detailing or sequencing changes resolved it.',
        Expert: 'Defend your structural system selection, seismic drift compliance, reinforcement congestion detailing, and lifecycle cost trade-offs.',
      },
    },
    whiteboard: {
      title: 'Structural Load Path & Site Engineering Canvas',
      prompt: 'Map the structural load-transfer chain or site infrastructure flow. Connect elements in load-transfer order and annotate spans, factored loads (kN), or soil bearing capacity.',
      nodePalette: [
        { type: 'slab', label: 'Two-Way RCC Slab', color: '#68745A' },
        { type: 'beam', label: 'Primary / Transfer Girder', color: '#C49D54' },
        { type: 'column', label: 'RCC / Composite Column', color: '#4F5A43' },
        { type: 'shearwall', label: 'Seismic Shear Wall', color: '#9A7532' },
        { type: 'footing', label: 'Raft / Pile Foundation', color: '#3B4237' },
        { type: 'soil', label: 'Bearing Stratum (SBC)', color: '#7D6A46' },
        { type: 'drain', label: 'Stormwater / Sub-drain', color: '#5E6853' },
        { type: 'brace', label: 'Lateral Bracing / Tie', color: '#8F6D42' },
      ],
      requiredConcepts: ['slab', 'beam', 'column', 'footing', 'soil'],
      starterNodes: [
        { id: 'c1', type: 'slab', label: 'Roof & Floor Slabs', x: 90, y: 120, spec: 'DL + LL (4 kN/m²)' },
        { id: 'c2', type: 'beam', label: 'Continuous Beams', x: 280, y: 120, spec: '6.5m Span · M25/Fe500' },
        { id: 'c3', type: 'column', label: 'Grid Columns', x: 470, y: 120, spec: '1.5(DL+LL) + EQ' },
        { id: 'c4', type: 'footing', label: 'Combined / Pile Cap', x: 660, y: 120, spec: 'Punching Shear OK' },
      ],
      starterEdges: [
        { id: 'ce1', from: 'c1', to: 'c2', label: 'Tributary Load' },
        { id: 'ce2', from: 'c2', to: 'c3', label: 'Shear + Moment' },
        { id: 'ce3', from: 'c3', to: 'c4', label: 'Axial Pu' },
      ],
    },
    numericalProblems: [
      {
        id: 'num-civil-beam',
        title: 'Simply Supported Beam Factored Mid-Span Moment',
        difficulty: 'Beginner',
        topic: 'Structural Analysis & Limit State Design',
        statement:
          'A simply supported beam of effective span L = 6.0 m carries a characteristic dead load of 12 kN/m (including self-weight) and a characteristic live load of 8 kN/m. Using a load factor of 1.5 for (DL + LL) per IS 456 / Limit State Design, calculate the maximum factored bending moment at mid-span in kN·m.',
        givens: [
          'Effective span L = 6.0 m',
          'Characteristic Dead Load = 12 kN/m',
          'Characteristic Live Load = 8 kN/m',
          'Partial safety factor for load γ_f = 1.5',
        ],
        unit: 'kN·m',
        expectedValue: 135,
        tolerance: 1.5,
        formulaHint: 'w_u = 1.5 × (DL + LL); M_u = (w_u · L²) / 8',
        expectedConcepts: ['factored load', 'bending moment', 'partial safety factor', 'simply supported', 'serviceability'],
        solutionSteps:
          '1. Total characteristic UDL w = 12 + 8 = 20 kN/m.\n2. Factored UDL w_u = 1.5 × 20 = 30 kN/m.\n3. Maximum factored bending moment M_u = (30 × 6²) / 8 = (30 × 36) / 8 = 135 kN·m.',
      },
      {
        id: 'num-civil-footing',
        title: 'Isolated Square Footing Minimum Width Sizing',
        difficulty: 'Intermediate',
        topic: 'Geotechnical & Foundation Design',
        statement:
          'An axially loaded square column transmits an unfactored service load of 1,100 kN (plus allow 10% of column load for footing self-weight and backfill). If the net safe bearing capacity (SBC) of the soil is 150 kN/m², calculate the minimum required width B (in meters) of a square footing.',
        givens: [
          'Column service load P = 1,100 kN',
          'Self-weight allowance = 10% of column load = 110 kN',
          'Safe Bearing Capacity SBC = 150 kN/m²',
        ],
        unit: 'm',
        expectedValue: 2.84,
        tolerance: 0.1,
        formulaHint: 'Total load on soil = 1.1 × P; Area A = Total Load / SBC; B = √A',
        expectedConcepts: ['bearing capacity', 'unfactored service load', 'punching shear', 'settlement', 'one-way shear'],
        solutionSteps:
          '1. Total vertical load on soil = 1,100 × 1.10 = 1,210 kN.\n2. Required footing area A = 1,210 / 150 = 8.067 m².\n3. Square footing width B = √8.067 = 2.84 m (round up to 2.9 m in detailing, then check factored one-way and two-way punching shear).',
      },
    ],
  },

  'cat-eee': {
    domainId: 'cat-eee',
    domainName: 'Electrical Engineering (EEE)',
    practicalType: 'numerical',
    whiteboardKind: 'Power Grid / Power Electronics / Control Schematic',
    standards: ['IEEE 519 Harmonics', 'IEC 61850 Substation', 'IEEE 1547 DER', 'IS / IEC 60909 Short-Circuit', 'NEC / IEC 60364'],
    coreSubjects: ['Power Systems & Protection', 'Power Electronics & Drives', 'Electrical Machines', 'Control Systems', 'Instrumentation & PLC', 'Renewable & BESS'],
    tools: ['MATLAB/Simulink', 'ETAP', 'PSS/E', 'PLECS', 'LTspice', 'AutoCAD Electrical', 'TIA Portal (PLC)'],
    rubricWeights: {
      technicalAccuracy: 'Circuit laws, per-unit fault/power calculations, converter duty, and stability margins',
      engineeringConcepts: 'Protection coordination, reactive power, harmonics (THD), and isolation/earthing safety',
      problemSolving: 'Fault isolation, thermal loss mitigation, and closed-loop transient stability',
      practicalUnderstanding: 'Switchgear selection, gate-driver layout, EMI filtering, and lockout-tagout safety',
    },
    keywords: [
      'voltage', 'current', 'power factor', 'harmonics', 'thd', 'relay', 'short circuit', 'fault',
      'transformer', 'inverter', 'pwm', 'duty cycle', 'inductor', 'capacitor', 'bode', 'phase margin',
      'pid', 'earthing', 'grounding', 'efficiency', 'torque', 'slip', 'mosfet', 'igbt',
    ],
    promptsByMode: {
      technical: {
        Beginner: 'Why do industrial plants install capacitor banks for power factor correction, and what happens if a switching transient resonates with system inductance?',
        Intermediate: 'Walk through how you select and coordinate overcurrent relays (50/51) between a feeder breaker and an upstream transformer breaker.',
        Advanced: 'A 48V-to-12V synchronous buck converter shows severe ringing at the switch node and excessive MOSFET heating. Diagnose parasitic inductance, dead-time losses, and snubber fixes.',
        Expert: 'Design a grid-following vs grid-forming inverter control strategy for an islandable solar + BESS microgrid maintaining voltage and frequency stability under sudden load steps.',
      },
      core_subjects: {
        Beginner: 'Explain slip in a 3-phase induction motor and draw/describe the torque-slip characteristic from starting to synchronous speed.',
        Intermediate: 'Explain per-unit normalization in power system analysis and why it simplifies multi-voltage transformer fault calculations.',
        Advanced: 'Using Bode plots, explain gain margin and phase margin, and how adding a lead vs lag compensator shapes closed-loop bandwidth and steady-state error.',
        Expert: 'Contrast SiC MOSFETs and Silicon IGBTs across switching losses, dv/dt stress, reverse recovery, and gate-drive negative bias requirements in an 800V EV traction inverter.',
      },
      architecture: {
        Beginner: 'Design a radial single-line diagram (SLD) feeding a 500 kVA industrial workshop from an 11 kV utility line, including protection and earthing.',
        Intermediate: 'Design a 5 kW bidirectional DC-DC + active front-end EV charger stage covering EMI filtering, galvanic isolation, and thermal dissipation.',
        Advanced: 'Architect a dual-redundant 33/11 kV industrial substation with bus-coupler auto-transfer, differential transformer protection (87T), and SCADA telemetry.',
        Expert: 'Design a high-bandwidth Field-Oriented Control (FOC) drive architecture for a 100 kW PMSM traction motor including current-loop sampling, MTPA, and field weakening.',
      },
      project_based: {
        Beginner: 'Explain the circuit topology, component ratings, and safety protections in your electrical or automation project.',
        Intermediate: 'Walk through your Simulink/PLECS/ETAP simulation results and how you verified ripple, efficiency, or fault levels on hardware.',
        Advanced: 'What failure modes (short-circuit, shoot-through, over-voltage, thermal runaway) can occur in your design and what hardware interlocks protect it?',
        Expert: 'Defend your magnetics sizing, switching frequency trade-offs, protection selectivity, and grid-code / EMC compliance verification.',
      },
    },
    whiteboard: {
      title: 'Power System & Power Electronics Canvas',
      prompt: 'Build the electrical single-line diagram or power conversion chain. Connect power buses and protection/control paths with voltage, kVA, and protection ratings.',
      nodePalette: [
        { type: 'grid', label: 'Utility Grid / DC Bus', color: '#68745A' },
        { type: 'transformer', label: 'Transformer (Δ-Y)', color: '#C49D54' },
        { type: 'breaker', label: 'Circuit Breaker + Relay', color: '#9A7532' },
        { type: 'converter', label: 'Inverter / DC-DC Stage', color: '#4F5A43' },
        { type: 'filter', label: 'LCL / EMI Filter', color: '#8F6D42' },
        { type: 'motor', label: '3-Ph Motor / Load', color: '#3B4237' },
        { type: 'bess', label: 'Battery / Solar DER', color: '#5E6853' },
        { type: 'ground', label: 'Earthing / Surge Arrester', color: '#7D6A46' },
      ],
      requiredConcepts: ['grid', 'breaker', 'converter', 'motor'],
      starterNodes: [
        { id: 'e1', type: 'grid', label: '11 kV Feeder Source', x: 70, y: 170, spec: '3-Ph · 50 Hz' },
        { id: 'e2', type: 'breaker', label: 'VCB + 50/51 Relay', x: 250, y: 170, spec: 'CT 400/5A' },
        { id: 'e3', type: 'transformer', label: '11kV / 415V Tx (1 MVA)', x: 450, y: 170, spec: 'Dyn11 · Z=5%' },
        { id: 'e4', type: 'motor', label: 'VFD + Induction Load', x: 660, y: 170, spec: 'PF 0.92 · THD <5%' },
      ],
      starterEdges: [
        { id: 'ee1', from: 'e1', to: 'e2', label: '11 kV Line' },
        { id: 'ee2', from: 'e2', to: 'e3', label: 'Protected Feed' },
        { id: 'ee3', from: 'e3', to: 'e4', label: '415V 3-Ph Bus' },
      ],
    },
    numericalProblems: [
      {
        id: 'num-eee-buck',
        title: 'Continuous-Conduction Buck Converter Inductance Sizing',
        difficulty: 'Intermediate',
        topic: 'Power Electronics',
        statement:
          'A synchronous buck converter steps down Vin = 48 V to Vout = 12 V at a switching frequency f_s = 100 kHz and load current I_out = 10 A. To limit the peak-to-peak inductor current ripple ΔI_L to 20% of the load current (2.0 A), calculate the minimum required inductance L in microhenries (µH).',
        givens: [
          'Vin = 48 V, Vout = 12 V',
          'Duty cycle D = Vout / Vin = 0.25',
          'Switching frequency f_s = 100 kHz = 100,000 Hz',
          'Allowable ripple ΔI_L = 0.20 × 10 A = 2.0 A',
        ],
        unit: 'µH',
        expectedValue: 45,
        tolerance: 1.5,
        formulaHint: 'L = ((Vin - Vout) · D) / (f_s · ΔI_L) = (Vout · (1 - D)) / (f_s · ΔI_L)',
        expectedConcepts: ['duty cycle', 'ripple current', 'continuous conduction', 'saturation current', 'switching frequency'],
        solutionSteps:
          '1. Duty cycle D = 12 / 48 = 0.25.\n2. Using V_L = L · (ΔI_L / (D·T_s)): L = (48 - 12) × 0.25 / (100,000 × 2.0) = 9 / 200,000 = 4.5 × 10⁻⁵ H = 45 µH.\n3. Verify core saturation rating exceeds I_peak = 10 + 1.0 = 11 A (plus transient margin).',
      },
      {
        id: 'num-eee-fault',
        title: 'Three-Phase Symmetrical Fault Current at Transformer Secondary',
        difficulty: 'Advanced',
        topic: 'Power Systems & Protection',
        statement:
          'A 1,000 kVA (1 MVA), 11 kV / 400 V three-phase transformer has a per-unit impedance Z_pu = 0.05 (5%) on its own base. Assuming an infinite upstream 11 kV bus, calculate the symmetrical 3-phase fault current on the 400 V secondary terminals in kiloamperes (kA). (Take √3 = 1.732)',
        givens: [
          'Transformer rating S_base = 1,000 kVA',
          'Secondary line-to-line voltage V_L = 400 V',
          'Per-unit impedance Z_pu = 0.05',
        ],
        unit: 'kA',
        expectedValue: 28.87,
        tolerance: 0.7,
        formulaHint: 'I_rated = S / (√3 · V_L); I_fault = I_rated / Z_pu',
        expectedConcepts: ['per-unit', 'short-circuit current', 'breaking capacity', 'infinite bus', 'switchgear rating'],
        solutionSteps:
          '1. Rated secondary current I_rated = 1,000,000 / (1.732 × 400) = 1,443.4 A = 1.443 kA.\n2. Symmetrical fault current I_fault = I_rated / Z_pu = 1.4434 / 0.05 = 28.87 kA.\n3. Secondary ACB breaking capacity must exceed ~30–36 kA (with asymmetry factor).',
      },
    ],
  },

  'cat-ece': {
    domainId: 'cat-ece',
    domainName: 'Electronics & Communication (ECE)',
    practicalType: 'numerical',
    whiteboardKind: 'VLSI / Embedded Hardware / RF Signal Chain',
    standards: ['IEEE 1800 SystemVerilog', 'AMBA AXI4', 'IPC-2221 PCB', 'I2C / SPI / CAN FD', 'DO-254 Hardware'],
    coreSubjects: ['Digital Logic & CMOS VLSI', 'Static Timing Analysis & RTL', 'Embedded C & RTOS', 'Analog Circuits & Op-Amps', 'Signals, DSP & Filters', 'RF, Antennas & PCB Integrity'],
    tools: ['Verilog / SystemVerilog', 'Vivado / Quartus', 'Cadence Virtuoso', 'LTspice', 'STM32CubeIDE', 'MATLAB', 'KiCad / Altium'],
    rubricWeights: {
      technicalAccuracy: 'Boolean/FSM timing equations, small-signal gain/bandwidth, Nyquist sampling, and CDC safety',
      engineeringConcepts: 'Setup/hold slack, metastability, impedance matching, noise figure, and interrupt latency',
      problemSolving: 'Clock-domain crossing, signal integrity/EMI debugging, and area-power-timing trade-offs',
      practicalUnderstanding: 'Oscilloscope/logic-analyzer bring-up, schematic decoupling, DMA/ISR hygiene, and DFT',
    },
    keywords: [
      'setup', 'hold', 'slack', 'metastability', 'cdc', 'synchronizer', 'verilog', 'fsm',
      'cmos', 'mosfet', 'gain', 'bandwidth', 'impedance', 'spi', 'i2c', 'dma', 'isr',
      'rtos', 'adc', 'nyquist', 'fft', 'fir', 'pcb', 'decoupling', 'smith chart',
    ],
    promptsByMode: {
      technical: {
        Beginner: 'Explain setup time and hold time in a D flip-flop. Why is a hold violation independent of clock frequency while a setup violation can be fixed by slowing the clock?',
        Intermediate: 'An STM32 firmware system drops UART bytes whenever an SPI DMA interrupt fires. Diagnose interrupt priority, ring-buffer race conditions, and deterministic fixes.',
        Advanced: 'Design a safe multi-bit bus transfer across two asynchronous clock domains (100 MHz to 156.25 MHz) without data corruption.',
        Expert: 'A mixed-signal 4-layer PCB with a 16-bit SAR ADC shows 12 dB worse SNR than simulation. Walk through ground plane splits, reference bypassing, and return-path coupling.',
      },
      core_subjects: {
        Beginner: 'Explain the Nyquist-Shannon sampling theorem, aliasing, and how an analog anti-aliasing low-pass filter protects an ADC.',
        Intermediate: 'Contrast dynamic power (CV²f) and static leakage power in scaled CMOS nodes, and explain clock gating vs power gating.',
        Advanced: 'Explain gain-bandwidth product (GBW) and phase margin in an operational amplifier, and why capacitive loads can cause ringing or oscillation.',
        Expert: 'Compare S-parameters (S11, S21) on a 50-ohm microstrip RF front-end and explain conjugate impedance matching using a Smith Chart.',
      },
      architecture: {
        Beginner: 'Design a synchronous finite state machine (Moore vs Mealy) for a UART receiver or traffic controller with glitch-free outputs.',
        Intermediate: 'Architect an industrial IoT sensor node with 24-bit ADC AFE, low-power MCU, BLE radio, and brownout-safe OTA firmware partitioning.',
        Advanced: 'Design an FPGA streaming DSP pipeline (AXI4-Stream) computing real-time 1024-point FFT + FIR filtering at 250 MSPS within BRAM and DSP-slice budgets.',
        Expert: 'Architect a high-speed SoC memory subsystem connecting dual CPU cores and DMA engines over an AXI4 interconnect with cache coherency and QoS arbitration.',
      },
      project_based: {
        Beginner: 'Walk through the schematic, firmware loop, or RTL testbench of your flagship electronics/embedded project.',
        Intermediate: 'How did you verify timing closure, power budget, or real-time interrupt latency in your ECE project?',
        Advanced: 'Describe a hardware bring-up bug (noise, metastability, I2C lockup, or impedance mismatch) you caught with lab instruments and how you fixed it.',
        Expert: 'Defend your architecture across PPA (Power, Performance, Area), signal/power integrity, and manufacturability (DFM/DFT).',
      },
    },
    whiteboard: {
      title: 'VLSI / Embedded & Signal Chain Canvas',
      prompt: 'Design the hardware block diagram or RTL pipeline. Connect clock/data/power paths and annotate bus widths, clock frequencies, or impedance specs.',
      nodePalette: [
        { type: 'sensor', label: 'Sensor / RF Antenna', color: '#68745A' },
        { type: 'afe', label: 'AFE / Op-Amp Filter', color: '#C49D54' },
        { type: 'adc', label: 'ADC / Mixed-Signal', color: '#9A7532' },
        { type: 'rtl', label: 'MCU / FPGA / RTL Core', color: '#4F5A43' },
        { type: 'pll', label: 'Clock / PLL + CDC', color: '#8F6D42' },
        { type: 'bus', label: 'AXI / SPI / CAN Bus', color: '#5E6853' },
        { type: 'pmic', label: 'PMIC / LDO Power Rail', color: '#7D6A46' },
        { type: 'memory', label: 'SRAM / Flash / FIFO', color: '#3B4237' },
      ],
      requiredConcepts: ['afe', 'adc', 'rtl', 'pmic'],
      starterNodes: [
        { id: 'ec1', type: 'sensor', label: 'Differential Sensor', x: 70, y: 170, spec: '0–50 mV Signal' },
        { id: 'ec2', type: 'afe', label: 'In-Amp + Anti-Alias LPF', x: 260, y: 170, spec: 'Gain 40 dB · fc=5kHz' },
        { id: 'ec3', type: 'adc', label: '16-Bit SAR ADC', x: 470, y: 170, spec: '100 kSPS · SPI' },
        { id: 'ec4', type: 'rtl', label: 'Cortex-M4 / FPGA DSP', x: 670, y: 170, spec: 'DMA + FIR Filter' },
      ],
      starterEdges: [
        { id: 'ece1', from: 'ec1', to: 'ec2', label: 'Analog Diff' },
        { id: 'ece2', from: 'ec2', to: 'ec3', label: 'Filtered Analog' },
        { id: 'ece3', from: 'ec3', to: 'ec4', label: 'SPI + DRDY' },
      ],
    },
    numericalProblems: [
      {
        id: 'num-ece-sta',
        title: 'Digital Timing Path Maximum Clock Frequency (STA)',
        difficulty: 'Intermediate',
        topic: 'VLSI & Static Timing Analysis',
        statement:
          'In a synchronous register-to-register path, the launching flip-flop has clock-to-Q delay t_cq = 0.6 ns, combinational logic propagation delay t_comb = 4.2 ns, receiving flip-flop setup time t_setup = 0.4 ns, and clock skew (receiving clock arrives earlier than launching clock, i.e., negative skew of -0.3 ns) reduces available cycle time by 0.3 ns. Calculate the maximum safe clock frequency in MHz.',
        givens: [
          't_cq = 0.6 ns',
          't_comb = 4.2 ns',
          't_setup = 0.4 ns',
          'Clock skew penalty = 0.3 ns (T_clk >= t_cq + t_comb + t_setup + 0.3)',
        ],
        unit: 'MHz',
        expectedValue: 181.82,
        tolerance: 2.5,
        formulaHint: 'T_min = t_cq + t_comb + t_setup + skew_penalty; f_max = 1000 / T_min(ns)',
        expectedConcepts: ['setup time', 'clock skew', 'critical path', 'hold margin', 'clock frequency'],
        solutionSteps:
          '1. Minimum clock period T_min = 0.6 + 4.2 + 0.4 + 0.3 = 5.5 ns.\n2. Maximum clock frequency f_max = 1 / (5.5 × 10⁻⁹ s) = 181.82 MHz.',
      },
      {
        id: 'num-ece-opamp',
        title: 'Non-Inverting Op-Amp Closed-Loop Bandwidth',
        difficulty: 'Beginner',
        topic: 'Analog Electronics & Feedback',
        statement:
          'An operational amplifier has a Gain-Bandwidth Product (GBW) of 12 MHz. It is configured as a non-inverting amplifier with feedback resistor R_f = 90 kΩ and ground resistor R_1 = 10 kΩ. Calculate the closed-loop -3 dB bandwidth in MHz.',
        givens: [
          'GBW = 12 MHz',
          'R_f = 90 kΩ, R_1 = 10 kΩ',
          'Non-inverting closed-loop gain A_v = 1 + (R_f / R_1)',
        ],
        unit: 'MHz',
        expectedValue: 1.2,
        tolerance: 0.05,
        formulaHint: 'A_v = 1 + R_f/R_1; f_3dB = GBW / A_v',
        expectedConcepts: ['gain bandwidth product', 'feedback factor', 'closed-loop gain', 'phase margin', 'slew rate'],
        solutionSteps:
          '1. Closed-loop DC gain A_v = 1 + (90 / 10) = 10 V/V (20 dB).\n2. Closed-loop -3 dB bandwidth f_3dB = 12 MHz / 10 = 1.2 MHz.',
      },
    ],
  },

  'cat-aero': {
    domainId: 'cat-aero',
    domainName: 'Aerospace & Aviation',
    practicalType: 'numerical',
    whiteboardKind: 'Flight Vehicle / Propulsion / Avionics Architecture',
    standards: ['FAR Part 25 / CS-25', 'DO-178C / DO-254', 'ARP4754A / ARP4761', 'MIL-STD-1553 / ARINC 429', 'NASA-STD'],
    coreSubjects: ['Aerodynamics & Compressible Flow', 'Aircraft Structures & Composites', 'Propulsion & Gas Dynamics', 'Flight Mechanics & Stability', 'Orbital & Space Systems', 'Avionics & GNC'],
    tools: ['ANSYS Fluent', 'OpenFOAM', 'CATIA', 'MATLAB/Simulink', 'XFLR5', 'NASTRAN/Patran', 'STK'],
    rubricWeights: {
      technicalAccuracy: 'Aerodynamic coefficients, compressible Mach relations, orbital delta-v, and load factors',
      engineeringConcepts: 'Static/dynamic stability, V-n envelope, stall margin, redundancy, and mass budgets',
      problemSolving: 'Lift-to-drag vs structural weight trade-offs, shock/thermal loads, and fault tolerance',
      practicalUnderstanding: 'Wind-tunnel/CFD y+ validation, composite layup defects, HIL testing, and airworthiness',
    },
    keywords: [
      'lift', 'drag', 'stall', 'reynolds', 'mach', 'shock', 'boundary layer', 'stability',
      'center of gravity', 'static margin', 'v-n diagram', 'load factor', 'composite', 'delta-v',
      'isp', 'specific impulse', 'nozzle', 'redundancy', 'do-178c', 'cfd', 'y+',
    ],
    promptsByMode: {
      technical: {
        Beginner: 'Explain induced drag vs parasitic drag on a finite wing and how aspect ratio and winglets change the drag polar.',
        Intermediate: 'Walk through how center-of-gravity (CG) travel affects longitudinal static stability (static margin) and elevator trim drag.',
        Advanced: 'A supersonic intake experiences shock-boundary-layer interaction causing unstart at Mach 2.1. Explain the physics and variable-geometry / bleed mitigations.',
        Expert: 'Design a triple-modular redundant fly-by-wire primary flight control architecture meeting ARP4754A / DO-178C DAL-A failure probabilities (< 10⁻⁹ per flight hour).',
      },
      core_subjects: {
        Beginner: 'Explain why a swept wing delays the critical Mach number and what pitch-up/spanwise flow hazards wing sweep introduces.',
        Intermediate: 'Walk through the ideal Brayton cycle for a turbofan engine and why bypass ratio improves propulsive efficiency at subsonic cruise.',
        Advanced: 'Contrast longitudinal short-period and phugoid dynamic modes, and explain how Dutch roll arises from lateral-directional coupling.',
        Expert: 'Derive the Tsiolkovsky rocket equation logic and explain staging mass-fraction sensitivity alongside gravity and drag losses during ascent.',
      },
      architecture: {
        Beginner: 'Lay out the weight, propulsion, wing loading, and tail-sizing trade loop for a 5 kg electric reconnaissance UAV.',
        Intermediate: 'Architect a 3U CubeSat ADCS, EPS (solar + Li-ion), and thermal control subsystem for a 550 km sun-synchronous orbit.',
        Advanced: 'Design a liquid bipropellant regeneratively cooled rocket thrust chamber & turbopump feed system addressing chamber cooling and pogo stability.',
        Expert: 'Design a composite primary wing box structure under +3.8g / -1.5g gust V-n loads addressing buckling, delamination, and lightning-strike protection.',
      },
      project_based: {
        Beginner: 'Walk through the airfoil selection, sizing calculations, and flight/simulation validation of your aerospace project.',
        Intermediate: 'How did you validate CFD lift/drag predictions (y+, grid independence) or orbital/GNC simulations in your project?',
        Advanced: 'Identify the single tightest mass, thermal, or stability margin in your flight vehicle design and how you tested edge cases.',
        Expert: 'Defend your subsystem interface budgets, failure modes (FMEA), and certification/test-campaign readiness.',
      },
    },
    whiteboard: {
      title: 'Aerospace Vehicle & Avionics Canvas',
      prompt: 'Map the flight vehicle subsystems, propulsion feed, or GNC redundancy architecture. Annotate mass, thrust, bus rates, or safety margins.',
      nodePalette: [
        { type: 'wing', label: 'Airframe / Wing Aero', color: '#68745A' },
        { type: 'propulsion', label: 'Propulsion / Nozzle', color: '#C49D54' },
        { type: 'fcc', label: 'Flight Computer (TMR)', color: '#4F5A43' },
        { type: 'imu', label: 'IMU / GNSS / Air Data', color: '#9A7532' },
        { type: 'actuator', label: 'Control Surface Actuator', color: '#8F6D42' },
        { type: 'bus', label: 'ARINC 429 / MIL-1553', color: '#5E6853' },
        { type: 'power', label: 'EPS / Redundant Bus', color: '#7D6A46' },
        { type: 'thermal', label: 'TPS / Thermal Control', color: '#3B4237' },
      ],
      requiredConcepts: ['wing', 'propulsion', 'fcc', 'imu'],
      starterNodes: [
        { id: 'a1', type: 'imu', label: 'Triple IMU + Pitot Air Data', x: 70, y: 170, spec: '400 Hz Voting' },
        { id: 'a2', type: 'fcc', label: 'Flight Control Computer', x: 270, y: 170, spec: 'DO-178C DAL-A' },
        { id: 'a3', type: 'actuator', label: 'Electro-Hydro Actuators', x: 480, y: 120, spec: 'Dual Fail-Op' },
        { id: 'a4', type: 'propulsion', label: 'FADEC + Propulsion Unit', x: 480, y: 230, spec: 'Thrust Vectoring' },
      ],
      starterEdges: [
        { id: 'ae1', from: 'a1', to: 'a2', label: 'ARINC 429' },
        { id: 'ae2', from: 'a2', to: 'a3', label: 'Surface Cmd' },
        { id: 'ae3', from: 'a2', to: 'a4', label: 'Throttle / TVC' },
      ],
    },
    numericalProblems: [
      {
        id: 'num-aero-stall',
        title: 'Aircraft Sea-Level Stall Speed Calculation',
        difficulty: 'Beginner',
        topic: 'Aerodynamics & Flight Performance',
        statement:
          'A light aircraft has mass m = 1,200 kg (take g = 9.81 m/s²), wing reference area S = 16 m², and maximum clean lift coefficient C_L,max = 1.50. At standard sea-level air density ρ = 1.225 kg/m³, calculate the level-flight stall speed V_stall in m/s.',
        givens: [
          'Weight W = m·g = 1,200 × 9.81 = 11,772 N',
          'Wing area S = 16 m²',
          'C_L,max = 1.50',
          'Sea-level density ρ = 1.225 kg/m³',
        ],
        unit: 'm/s',
        expectedValue: 28.30,
        tolerance: 0.6,
        formulaHint: 'W = 0.5 · ρ · V_stall² · S · C_L,max  =>  V_stall = √((2·W) / (ρ·S·C_L,max))',
        expectedConcepts: ['lift equation', 'stall speed', 'wing loading', 'cl max', 'air density'],
        solutionSteps:
          '1. Weight W = 1,200 × 9.81 = 11,772 N.\n2. V_stall² = (2 × 11,772) / (1.225 × 16 × 1.50) = 23,544 / 29.4 = 800.82.\n3. V_stall = √800.82 = 28.30 m/s (≈ 55 knots).',
      },
      {
        id: 'num-aero-deltav',
        title: 'Orbital Stage Ideal Delta-V (Tsiolkovsky Equation)',
        difficulty: 'Intermediate',
        topic: 'Propulsion & Space Systems',
        statement:
          'A spacecraft propulsion stage has specific impulse I_sp = 320 s (take g_0 = 9.81 m/s²), initial wet mass m_0 = 2,500 kg, and final dry burnout mass m_f = 920 kg. Calculate the ideal delta-v (Δv) delivered in m/s.',
        givens: [
          'I_sp = 320 s, g_0 = 9.81 m/s² (effective exhaust velocity v_e = 3,139.2 m/s)',
          'Initial mass m_0 = 2,500 kg',
          'Final burnout mass m_f = 920 kg',
        ],
        unit: 'm/s',
        expectedValue: 3138.0,
        tolerance: 45,
        formulaHint: 'Δv = I_sp · g_0 · ln(m_0 / m_f)',
        expectedConcepts: ['tsiolkovsky', 'specific impulse', 'mass ratio', 'propellant fraction', 'delta-v'],
        solutionSteps:
          '1. Mass ratio m_0 / m_f = 2,500 / 920 = 2.7174.\n2. ln(2.7174) = 0.99967.\n3. Δv = 320 × 9.81 × 0.99967 ≈ 3,138 m/s.',
      },
    ],
  },

  'cat-chemical': {
    domainId: 'cat-chemical',
    domainName: 'Chemical Engineering',
    practicalType: 'numerical',
    whiteboardKind: 'Process Flow Diagram (PFD) & P&ID Control Loop',
    standards: ['ASME BPVC', 'API 520/521 Relief', 'OSHA PSM 1910.119', 'ISA-84 / IEC 61511 SIL', 'TEMA Heat Exchangers'],
    coreSubjects: ['Material & Energy Balances', 'Chemical Thermodynamics & VLE', 'Reaction Engineering (CSTR/PFR)', 'Separation & Distillation', 'Transport Phenomena', 'Process Control & HAZOP'],
    tools: ['Aspen Plus', 'Aspen HYSYS', 'MATLAB', 'COMSOL', 'AutoCAD P&ID', 'CHEMCAD'],
    rubricWeights: {
      technicalAccuracy: 'Mass/energy balance closure, VLE/McCabe-Thiele, reaction kinetics, and dimensionless numbers',
      engineeringConcepts: 'Selectivity vs conversion, pinch/heat integration, relief sizing, and runaway safety',
      problemSolving: 'Debottlenecking columns/reactors, cavitation/flooding diagnosis, and control loop tuning',
      practicalUnderstanding: 'P&ID instrumentation, HAZOP deviations, relief valves, and pump NPSH margins',
    },
    keywords: [
      'mass balance', 'energy balance', 'conversion', 'selectivity', 'yield', 'distillation',
      'reflux', 'vle', 'azeotrope', 'cstr', 'pfr', 'residence time', 'npsh', 'cavitation',
      'hazop', 'p&id', 'psv', 'relief', 'pid', 'cascade', 'fouling', 'heat integration',
    ],
    promptsByMode: {
      technical: {
        Beginner: 'Explain NPSH available vs NPSH required for a centrifugal pump transferring hot boiling solvent, and how cavitation damages the impeller.',
        Intermediate: 'A distillation column shows sharp loss of separation efficiency and rising differential pressure across the top trays. Diagnose flooding vs weeping vs foaming.',
        Advanced: 'An exothermic liquid-phase reaction in a jacketed CSTR shows multiple steady states and potential thermal runaway. Walk through cooling failure safeguards and SIL interlocks.',
        Expert: 'Design a heat-integrated process sequence for an azeotropic ethanol-water separation comparing pressure-swing distillation vs extractive distillation.',
      },
      core_subjects: {
        Beginner: 'Contrast CSTR and PFR residence time distributions and explain why a PFR gives higher conversion per unit volume for positive-order reactions.',
        Intermediate: 'Explain McCabe-Thiele stages, minimum reflux ratio (R_min), and the economic trade-off between capital (tray count) and operating cost (reboiler duty).',
        Advanced: 'Discuss VLE non-ideality using activity coefficients (NRTL/UNIQUAC) and how minimum-boiling azeotropes constrain simple distillation.',
        Expert: 'Walk through a HAZOP node analysis (guidewords: More Flow, No Cooling, Reverse Flow) on a high-pressure catalytic hydrotreater.',
      },
      architecture: {
        Beginner: 'Sketch a clean Process Flow Diagram (PFD) for a continuous reactor followed by flash separation and product recycle, noting purge stream purpose.',
        Intermediate: 'Design a cascade + ratio control P&ID architecture around a continuous exothermic reactor and overhead condenser.',
        Advanced: 'Architect a plant-wide debottlenecking and pinch-analysis heat-recovery network cutting external steam duty by 25% without violating controllability.',
        Expert: 'Design an emergency pressure-relief and flare header system (API 520/521) protecting a multi-column hydrocarbon fractionation train.',
      },
      project_based: {
        Beginner: 'Walk through your Aspen simulation or lab experiment—how did you verify mass and energy balances closed cleanly?',
        Intermediate: 'How did you choose the thermodynamic property package (Peng-Robinson, NRTL, UNIFAC) and size major equipment in your project?',
        Advanced: 'Walk through the worst-case HAZOP failure scenario in your plant design and the layered instrumentation/PSV protections you specified.',
        Expert: 'Defend your reactor-separator recycle economics, energy integration, and safety instrumented system (SIS) design.',
      },
    },
    whiteboard: {
      title: 'Chemical Process (PFD / P&ID) Canvas',
      prompt: 'Construct the chemical process flow & control loop diagram. Connect process streams and control signals, and annotate flowrates, T/P, and safety relief.',
      nodePalette: [
        { type: 'feed', label: 'Feed Drum / Pump', color: '#68745A' },
        { type: 'hx', label: 'Pre-Heater / Cooler', color: '#C49D54' },
        { type: 'reactor', label: 'CSTR / PFR Reactor', color: '#4F5A43' },
        { type: 'column', label: 'Distillation Column', color: '#9A7532' },
        { type: 'condenser', label: 'Condenser / Reboiler', color: '#8F6D42' },
        { type: 'control', label: 'PID / Cascade Loop', color: '#5E6853' },
        { type: 'psv', label: 'PSV Safety Relief', color: '#8F4A44' },
        { type: 'separator', label: 'Flash / Membrane Unit', color: '#3B4237' },
      ],
      requiredConcepts: ['feed', 'reactor', 'column', 'control', 'psv'],
      starterNodes: [
        { id: 'ch1', type: 'feed', label: 'Feed Pump (NPSH > 3m)', x: 70, y: 170, spec: '10 t/h @ 25°C' },
        { id: 'ch2', type: 'hx', label: 'Feed-Effluent Exchanger', x: 255, y: 170, spec: 'Pre-heat 110°C' },
        { id: 'ch3', type: 'reactor', label: 'Jacketed CSTR + PSV', x: 460, y: 170, spec: 'X=85% · 8 bar' },
        { id: 'ch4', type: 'column', label: 'Fractionation Column', x: 670, y: 170, spec: 'R=1.4·Rmin' },
      ],
      starterEdges: [
        { id: 'che1', from: 'ch1', to: 'ch2', label: 'Flow Control (FC)' },
        { id: 'che2', from: 'ch2', to: 'ch3', label: 'Preheated Feed' },
        { id: 'che3', from: 'ch3', to: 'ch4', label: 'Reactor Effluent' },
      ],
    },
    numericalProblems: [
      {
        id: 'num-chem-cstr',
        title: 'Isothermal First-Order CSTR Reactor Volume Sizing',
        difficulty: 'Intermediate',
        topic: 'Chemical Reaction Engineering',
        statement:
          'A liquid-phase irreversible first-order reaction (A → B) with rate constant k = 0.25 min⁻¹ is carried out in an isothermal CSTR. The volumetric feed flowrate is v_0 = 200 L/min and the required conversion of A is X = 80% (0.80). Calculate the required reactor liquid volume V in liters (L).',
        givens: [
          'First-order kinetics: -r_A = k · C_A = k · C_A0 · (1 - X)',
          'Rate constant k = 0.25 min⁻¹',
          'Volumetric flowrate v_0 = 200 L/min',
          'Target conversion X = 0.80',
        ],
        unit: 'L',
        expectedValue: 3200,
        tolerance: 50,
        formulaHint: 'CSTR design equation: τ = V / v_0 = X / (k · (1 - X))',
        expectedConcepts: ['cstr design equation', 'space time', 'conversion', 'rate constant', 'first-order kinetics'],
        solutionSteps:
          '1. Space time τ = X / (k · (1 - X)) = 0.80 / (0.25 × (1 - 0.80)) = 0.80 / 0.05 = 16 min.\n2. Reactor volume V = v_0 × τ = 200 L/min × 16 min = 3,200 L (3.2 m³).',
      },
      {
        id: 'num-chem-distill',
        title: 'Binary Distillation Material Balance (Distillate Flowrate)',
        difficulty: 'Beginner',
        topic: 'Separation Processes & Mass Balance',
        statement:
          'A binary feed of F = 100 kmol/h containing 45 mol% benzene (z_F = 0.45) and 55 mol% toluene enters a steady-state distillation column. The overhead distillate leaves at x_D = 0.95 benzene, and the bottoms leaves at x_B = 0.05 benzene. Calculate the distillate molar flowrate D in kmol/h.',
        givens: [
          'Feed F = 100 kmol/h, z_F = 0.45',
          'Distillate composition x_D = 0.95',
          'Bottoms composition x_B = 0.05',
        ],
        unit: 'kmol/h',
        expectedValue: 44.44,
        tolerance: 1.0,
        formulaHint: 'F = D + B and F·z_F = D·x_D + B·x_B  =>  D = F · (z_F - x_B) / (x_D - x_B)',
        expectedConcepts: ['mass balance', 'component balance', 'distillate', 'bottoms', 'steady state'],
        solutionSteps:
          '1. Substitute B = F - D into the benzene balance: 100(0.45) = D(0.95) + (100 - D)(0.05).\n2. 45 = 5 + 0.90·D  =>  D = 40 / 0.90 = 44.44 kmol/h (and B = 55.56 kmol/h).',
      },
    ],
  },
};

export const COMPANY_INTERVIEW_PROFILES = [
  // CS & AI
  {
    id: 'comp-google',
    name: 'Google',
    companyType: 'MNC / Product',
    domains: ['cat-cs-software'],
    rounds: ['DSA & Algorithmic Coding (45m)', 'System Architecture & Scalability', 'Googleyness & Leadership'],
    emphasis: 'Clean asymptotic optimality, edge-case rigor, large-scale distributed consistency, and structured ambiguity resolution.',
    openingPrompt: 'Google Interview Simulation: Design a globally distributed rate-limiting and abuse-detection gateway processing 1M RPS with sub-15ms overhead, and justify your state synchronization strategy.',
  },
  {
    id: 'comp-microsoft',
    name: 'Microsoft',
    companyType: 'MNC / Enterprise Cloud',
    domains: ['cat-cs-software', 'cat-ece'],
    rounds: ['Problem Solving & Clean Code', 'Low-Level / High-Level Design', 'Ownership & Growth Mindset'],
    emphasis: 'Maintainable OOP/API design, multi-tenant cloud reliability, debugging skills, and collaborative engineering.',
    openingPrompt: 'Microsoft Interview Simulation: Architect a multi-tenant job scheduling service for Azure-scale workloads supporting priorities, retries, dead-letter queues, and noisy-neighbor isolation.',
  },
  {
    id: 'comp-sarvam',
    name: 'Sarvam AI',
    companyType: 'AI Startup',
    domains: ['cat-cs-software'],
    rounds: ['Applied ML / Python Systems', 'LLM Serving & Latency Optimization', 'Founding Engineering Ownership'],
    emphasis: 'Practical PyTorch/inference engineering, streaming latency budgets, evaluation pipelines, and rapid iteration.',
    openingPrompt: 'Sarvam AI Simulation: Design a real-time multilingual voice-agent pipeline (ASR -> LLM -> TTS) keeping end-to-end turn latency under 450ms while handling interruptions.',
  },

  // Mechanical & Automotive
  {
    id: 'comp-tata-motors',
    name: 'Tata Motors',
    companyType: 'Automotive / EV Manufacturing',
    domains: ['cat-mech', 'cat-eee'],
    rounds: ['Core Mechanics & Thermodynamics', 'Vehicle Subsystem / CAD & GD&T', 'Plant & Reliability Fit'],
    emphasis: 'First-principles strength of materials, EV thermal/drivetrain packaging, DFM/DFA, and validation testing.',
    openingPrompt: 'Tata Motors Simulation: An EV SUV rear subframe experiences fatigue cracking near a suspension mounting bracket during proving-ground durability tests. Walk through your root-cause investigation and redesign.',
  },
  {
    id: 'comp-bosch',
    name: 'Bosch Global Engineering',
    companyType: 'MNC / Mobility & Mechatronics',
    domains: ['cat-mech', 'cat-ece', 'cat-eee'],
    rounds: ['Core Engineering Physics & Tolerance Analysis', 'Embedded / Mechatronic System Design', 'Quality & FMEA Mindset'],
    emphasis: 'Precision tolerance stack-ups, DFMEA/PFMEA rigor, functional safety, and closed-loop electromechanical control.',
    openingPrompt: 'Bosch Simulation: Walk through a DFMEA for an automotive electro-hydraulic braking actuator—how do you verify tolerance stack-up and fail-safe redundancy?',
  },
  {
    id: 'comp-ather',
    name: 'Ather Energy',
    companyType: 'EV Product Startup',
    domains: ['cat-mech', 'cat-eee', 'cat-ece'],
    rounds: ['First-Principles Hardware Teardown', 'Thermal / BMS / Structural Trade-offs', 'Hands-On Prototyping'],
    emphasis: 'Mass/cost/thermal trade-offs in compact two-wheeler EVs, IP67 sealing, aluminum die-casting DFM, and real-world abuse testing.',
    openingPrompt: 'Ather Energy Simulation: Design an IP67 cast-aluminum battery enclosure balancing structural crash protection, passive/active thermal rejection, and serviceability.',
  },

  // Civil & Infrastructure
  {
    id: 'comp-lt-const',
    name: 'Larsen & Toubro (L&T Construction)',
    companyType: 'Engineering & EPC Major',
    domains: ['cat-civil', 'cat-mech', 'cat-eee'],
    rounds: ['Core Structural / Site Engineering', 'IS Code & Practical Construction QA', 'Project Execution & Safety'],
    emphasis: 'IS 456/IS 1893 design fluency, concrete technology, bar bending, deep foundations, and site HSE governance.',
    openingPrompt: 'L&T Construction Simulation: During deep metro-station excavation in high-water-table silty sand, inclinometers show unexpected diaphragm-wall deflection. Walk through immediate stabilization and design checks.',
  },
  {
    id: 'comp-aecom',
    name: 'AECOM / Jacobs Infrastructure',
    companyType: 'Global Engineering Consultancy',
    domains: ['cat-civil'],
    rounds: ['Structural / Geo / Transport Analysis', 'BIM Coordination & International Codes', 'Client & Multidisciplinary Delivery'],
    emphasis: 'Load-path verification, Eurocode/ACI/AASHTO standards, BIM ISO 19650 clash governance, and sustainable infrastructure.',
    openingPrompt: 'AECOM Simulation: Walk through how you reconcile ETABS/SAP2000 seismic drift compliance with architectural transfer girders and MEP clash corridors in a 20-story mixed-use tower.',
  },

  // Electrical (EEE)
  {
    id: 'comp-siemens',
    name: 'Siemens Energy',
    companyType: 'MNC / Power & Grid',
    domains: ['cat-eee'],
    rounds: ['Power Systems & Protection', 'Grid Automation & Machines', 'Safety & Engineering Ethics'],
    emphasis: 'Fault calculations, relay coordination, transformer diagnostics, HV switchgear, and grid stability.',
    openingPrompt: 'Siemens Energy Simulation: A 132/33 kV substation experiences sympathetic tripping on an adjacent healthy feeder during a downstream ground fault. Diagnose CT saturation / relay coordination.',
  },
  {
    id: 'comp-abb',
    name: 'ABB',
    companyType: 'MNC / Electrification & Automation',
    domains: ['cat-eee', 'cat-mech'],
    rounds: ['Drives, Switchgear & Control Theory', 'Industrial Automation & PLC/SCADA', 'System Reliability'],
    emphasis: 'VFD motor control, harmonic mitigation (IEEE 519), arc-flash/short-circuit protection, and industrial protocols.',
    openingPrompt: 'ABB Simulation: Design an industrial motor-drive & harmonic-mitigation architecture for three 250 kW VFD pumps operating on a weak factory transformer bus.',
  },

  // Electronics & VLSI (ECE)
  {
    id: 'comp-qualcomm',
    name: 'Qualcomm',
    companyType: 'MNC / Semiconductor Product',
    domains: ['cat-ece', 'cat-cs-software'],
    rounds: ['Digital Logic, STA & RTL Coding', 'SoC Architecture / Embedded RTOS', 'Low-Power & Debug'],
    emphasis: 'Setup/hold slack closure, asynchronous CDC, AXI bus bandwidth, low-power clock/power gating, and C bit-manipulation.',
    openingPrompt: 'Qualcomm Simulation: Design a low-power SoC peripheral DMA + FIFO pipeline bridging a 400 MHz core domain and a 100 MHz sensor clock domain without metastability or buffer overflow.',
  },
  {
    id: 'comp-ti',
    name: 'Texas Instruments',
    companyType: 'MNC / Analog & Embedded Silicon',
    domains: ['cat-ece', 'cat-eee'],
    rounds: ['Analog Circuits & Op-Amps', 'Mixed-Signal / Power Management', 'First-Principles Circuit Intuition'],
    emphasis: 'Bode stability, RC/RLC transient intuition by inspection, noise/offset budgeting, and LDO/switching regulator design.',
    openingPrompt: 'Texas Instruments Simulation: Analyze by inspection the DC operating point, dominant poles, and phase margin of a two-stage Miller-compensated CMOS operational amplifier driving a 50 pF load.',
  },

  // Aerospace & Defense
  {
    id: 'comp-airbus',
    name: 'Airbus',
    companyType: 'MNC / Commercial Aerospace',
    domains: ['cat-aero', 'cat-mech', 'cat-ece'],
    rounds: ['Aerodynamics / Structures / Avionics', 'Systems Engineering & Airworthiness', 'Safety Culture'],
    emphasis: 'FAR/CS-25 airworthiness, fatigue/damage tolerance, weight optimization, and DO-178C/ARP4754A safety rigor.',
    openingPrompt: 'Airbus Simulation: Walk through how you balance aerodynamic wing-tip vortex drag reduction against aeroelastic flutter margin and wing-root bending moment.',
  },
  {
    id: 'comp-skyroot',
    name: 'Skyroot Aerospace / SpaceTech',
    companyType: 'Space & Launch Startup',
    domains: ['cat-aero', 'cat-mech', 'cat-chemical'],
    rounds: ['Propulsion / Orbital / Structures Deep-Dive', 'Hardware Test-Stand Failure Analysis', 'First-Principles Speed'],
    emphasis: 'Specific impulse, structural mass fraction, cryogenic/solid propulsion safety, and rapid test-stand iteration.',
    openingPrompt: 'Skyroot Simulation: During a hot-fire static test, chamber pressure oscillates at 180 Hz with a 12% drop in nozzle efficiency. Diagnose combustion instability vs throat erosion.',
  },

  // Chemical & Process
  {
    id: 'comp-reliance',
    name: 'Reliance Industries (O2C / Refining)',
    companyType: 'Process & Petrochemical Major',
    domains: ['cat-chemical', 'cat-mech', 'cat-eee'],
    rounds: ['Mass/Energy Balance & Unit Operations', 'Plant Troubleshooting & Safety', 'Leadership & Shift Ownership'],
    emphasis: 'Distillation troubleshooting, heat exchanger fouling, pump NPSH, catalytic reactor runaways, and OSHA PSM.',
    openingPrompt: 'Reliance Simulation: An atmospheric crude distillation column shows rising overhead temperature and off-spec naphtha end-point despite constant reflux rate. Walk through your plant troubleshooting tree.',
  },
  {
    id: 'comp-honeywell-uop',
    name: 'Honeywell UOP',
    companyType: 'Process Technology & Controls MNC',
    domains: ['cat-chemical', 'cat-eee'],
    rounds: ['Thermodynamics & Process Simulation', 'P&ID / Control & HAZOP', 'Client Process Optimization'],
    emphasis: 'VLE modeling, catalyst deactivation kinetics, cascade/APC control loops, and relief sizing.',
    openingPrompt: 'Honeywell UOP Simulation: Design a safe P&ID control and emergency interlock scheme for a high-pressure exothermic catalytic reactor feeding a downstream stabilizer column.',
  },
];

// Normalize any user academic department or roadmap category into one of our 7 canonical engineering domain IDs
export function resolveCanonicalDomainId(rawInput = '') {
  const s = String(rawInput || '').toLowerCase();
  if (!s) return 'cat-cs-software';
  if (s.includes('mech') || s.includes('auto') || s.includes('thermal') || s.includes('manufactur') || s.includes('cad')) {
    return 'cat-mech';
  }
  if (s.includes('civil') || s.includes('struct') || s.includes('geotech') || s.includes('bim') || s.includes('construct')) {
    return 'cat-civil';
  }
  if (s.includes('eee') || s.includes('electrical') || s.includes('power sys') || s.includes('power elec') || s.includes('smart grid')) {
    return 'cat-eee';
  }
  if (s.includes('ece') || s.includes('electronics') || s.includes('vlsi') || s.includes('embedded') || s.includes('signal') || s.includes('rf') || s.includes('semiconductor')) {
    return 'cat-ece';
  }
  if (s.includes('aero') || s.includes('aviat') || s.includes('space') || s.includes('propulsion') || s.includes('flight')) {
    return 'cat-aero';
  }
  if (s.includes('chem') || s.includes('process') || s.includes('distill') || s.includes('petro')) {
    return 'cat-chemical';
  }
  return 'cat-cs-software';
}
