// Industry-Relevant YouTube Resource Engine
// Strict truthfulness & verification policy:
// - Primary sources: Working engineers, industry practitioners, specialized tool experts & case-study creators (Indian + International).
// - University/academic channels (NPTEL, MIT OCW, LearnChemE) appear ONLY as supplementary references.
// - Never invent fake 11-character YouTube video IDs, titles, or creator claims.
// - Verified entries carry verificationStatus: 'verified'; unverified or channel-search items are explicitly labeled 'unverified' unless verified live via YouTube Data API v3 or oEmbed.

const VERIFIED_WATCH_VIDEOS = [
  {
    id: 'yt-karpathy-gpt',
    domains: ['cs-ai', 'ai-and-data'],
    roleIds: ['role-aiml-engineer'],
    topicIds: ['top-aiml-attention', 'top-aiml-grad'],
    creatorName: 'Andrej Karpathy',
    creatorCredential: 'Former Director of AI at Tesla / OpenAI Founding Member',
    creatorRegion: 'International',
    sourceTier: 'industry_practitioner',
    videoTitle: "Let's build GPT: from scratch, in code, spelled out",
    videoId: 'kCc8FmEb1nY',
    videoUrl: 'https://www.youtube.com/watch?v=kCc8FmEb1nY',
    thumbnailUrl: 'https://i.ytimg.com/vi/kCc8FmEb1nY/hqdefault.jpg',
    language: 'English',
    duration: '1h 56m',
    difficulty: 'Intermediate → Advanced',
    skillsCovered: ['PyTorch', 'Self-Attention', 'Causal Masking', 'Transformer Decoder'],
    whyRecommended: 'Builds a working Transformer language model line-by-line from raw matrix math to batched multi-head self-attention.',
    industryRelevance: 'Directly builds the architectural intuition needed for LLM debugging, inference optimization, and AI engineering interviews.',
    verificationStatus: 'verified',
    verificationSource: 'Verified YouTube Watch ID',
  },
  {
    id: 'yt-karpathy-gpt2',
    domains: ['cs-ai', 'ai-and-data'],
    roleIds: ['role-aiml-engineer'],
    topicIds: ['top-aiml-attention', 'top-aiml-serving'],
    creatorName: 'Andrej Karpathy',
    creatorCredential: 'AI Systems Practitioner',
    creatorRegion: 'International',
    sourceTier: 'industry_practitioner',
    videoTitle: "Let's reproduce GPT-2 (124M)",
    videoId: 'l8pRSuU81PU',
    videoUrl: 'https://www.youtube.com/watch?v=l8pRSuU81PU',
    thumbnailUrl: 'https://i.ytimg.com/vi/l8pRSuU81PU/hqdefault.jpg',
    language: 'English',
    duration: '4h 01m',
    difficulty: 'Advanced',
    skillsCovered: ['Mixed Precision (bf16)', 'torch.compile', 'FlashAttention', 'Distributed Data Parallel'],
    whyRecommended: 'Shows real production GPU optimization techniques—kernel fusion, tensor cores, and throughput benchmarking.',
    industryRelevance: 'Essential for ML engineers profiling GPU utilization and scaling training runs.',
    verificationStatus: 'verified',
    verificationSource: 'Verified YouTube Watch ID',
  },
  {
    id: 'yt-krishnaik-transformers',
    domains: ['cs-ai', 'ai-and-data'],
    roleIds: ['role-aiml-engineer'],
    topicIds: ['top-aiml-attention'],
    creatorName: 'Krish Naik',
    creatorCredential: 'Lead Data Scientist & Applied ML Educator (India)',
    creatorRegion: 'India',
    sourceTier: 'technical_educator',
    videoTitle: 'Live - Transformers Indepth Architecture Understanding - Attention Is All You Need',
    videoId: '5sZ2ZO9u_9s',
    videoUrl: 'https://www.youtube.com/watch?v=5sZ2ZO9u_9s',
    thumbnailUrl: 'https://i.ytimg.com/vi/5sZ2ZO9u_9s/hqdefault.jpg',
    language: 'English',
    duration: '1h 20m+',
    difficulty: 'Intermediate',
    skillsCovered: ['Encoder-Decoder Attention', 'Positional Encoding', 'LayerNorm', 'LLM Foundations'],
    whyRecommended: 'Clear practitioner breakdown connecting Transformer math to applied NLP & interview questions in Indian tech hiring.',
    industryRelevance: 'Prepares candidates to explain attention mechanisms clearly in applied AI interviews.',
    verificationStatus: 'verified',
    verificationSource: 'Verified YouTube Watch ID',
  },
  {
    id: 'yt-krishnaik-pytorch',
    domains: ['cs-ai', 'ai-and-data'],
    roleIds: ['role-aiml-engineer'],
    topicIds: ['top-aiml-grad', 'top-aiml-biasvar'],
    creatorName: 'Krish Naik',
    creatorCredential: 'Lead Data Scientist & Applied ML Educator (India)',
    creatorRegion: 'India',
    sourceTier: 'technical_educator',
    videoTitle: 'PyTorch Tutorials Series',
    videoId: 'HOTzBguMgeU',
    videoUrl: 'https://www.youtube.com/watch?v=HOTzBguMgeU',
    thumbnailUrl: 'https://i.ytimg.com/vi/HOTzBguMgeU/hqdefault.jpg',
    language: 'English',
    duration: 'Series',
    difficulty: 'Beginner → Intermediate',
    skillsCovered: ['PyTorch Tensors', 'Autograd', 'Optimizers', 'Neural Training Loops'],
    whyRecommended: 'Hands-on PyTorch training pipeline fundamentals tailored to placement and applied ML builds.',
    industryRelevance: 'Builds muscle memory for PyTorch Dataset, DataLoader, and optimization loops.',
    verificationStatus: 'verified',
    verificationSource: 'Verified YouTube Watch ID',
  },
  {
    id: 'yt-campusx-crossattn',
    domains: ['cs-ai', 'ai-and-data'],
    roleIds: ['role-aiml-engineer'],
    topicIds: ['top-aiml-attention'],
    creatorName: 'CampusX (Nitish Singh)',
    creatorCredential: 'Applied ML & Data Science Practitioner (India)',
    creatorRegion: 'India',
    sourceTier: 'technical_educator',
    videoTitle: 'Cross Attention in Transformers | Deep Learning',
    videoId: 'B83gqD3a0Zo',
    videoUrl: 'https://www.youtube.com/watch?v=B83gqD3a0Zo',
    thumbnailUrl: 'https://i.ytimg.com/vi/B83gqD3a0Zo/hqdefault.jpg',
    language: 'Hindi / Hinglish',
    duration: '30m+',
    difficulty: 'Intermediate',
    skillsCovered: ['Cross-Attention', 'Encoder-Decoder QKV Mapping', 'Transformer Internals'],
    whyRecommended: 'Intuitive Hindi/Hinglish geometric walkthrough of how Query, Key, and Value interact across sequences.',
    industryRelevance: 'Helps Indian engineering students master multimodal and seq2seq attention.',
    verificationStatus: 'verified',
    verificationSource: 'Verified YouTube Watch ID',
  },
  {
    id: 'yt-digikey-freertos',
    domains: ['ece', 'electronics-communication'],
    roleIds: ['role-ece-embedded'],
    topicIds: ['top-emb-rtos'],
    creatorName: 'Digi-Key (Shawn Hymel)',
    creatorCredential: 'Embedded Systems Engineer & Technical Educator',
    creatorRegion: 'International',
    sourceTier: 'industry_practitioner',
    videoTitle: 'Getting Started with STM32 and Nucleo: Part 3 - How to Run Multiple Threads w/ CMSIS-RTOS',
    videoId: 'OPrcpbKNSjU',
    videoUrl: 'https://www.youtube.com/watch?v=OPrcpbKNSjU',
    thumbnailUrl: 'https://i.ytimg.com/vi/OPrcpbKNSjU/hqdefault.jpg',
    language: 'English',
    duration: '15m+',
    difficulty: 'Intermediate',
    skillsCovered: ['STM32CubeIDE', 'FreeRTOS / CMSIS-RTOS', 'Task Scheduling', 'Real-Time Firmware'],
    whyRecommended: 'Demonstrates moving from bare-metal superloops to deterministic multi-threaded FreeRTOS tasks on real STM32 hardware.',
    industryRelevance: 'Directly reflects production RTOS bring-up workflows in IoT, robotics, and automotive firmware.',
    verificationStatus: 'verified',
    verificationSource: 'Verified YouTube Watch ID',
  },
  {
    id: 'yt-digikey-i2c',
    domains: ['ece', 'electronics-communication'],
    roleIds: ['role-ece-embedded'],
    topicIds: ['top-emb-rtos', 'top-emb-c'],
    creatorName: 'Digi-Key (Shawn Hymel)',
    creatorCredential: 'Embedded Systems Engineer & Technical Educator',
    creatorRegion: 'International',
    sourceTier: 'industry_practitioner',
    videoTitle: 'Getting Started with STM32 and Nucleo: Part 2 - How to Use I2C',
    videoId: 'isOekyygpR8',
    videoUrl: 'https://www.youtube.com/watch?v=isOekyygpR8',
    thumbnailUrl: 'https://i.ytimg.com/vi/isOekyygpR8/hqdefault.jpg',
    language: 'English',
    duration: '15m+',
    difficulty: 'Beginner → Intermediate',
    skillsCovered: ['I2C Bus Protocol', 'STM32 HAL', 'Sensor Interfacing', 'Logic Verification'],
    whyRecommended: 'Hands-on walkthrough reading real digital temperature sensors over I2C with register addressing.',
    industryRelevance: 'I2C sensor bring-up is a day-one expectation for Embedded Systems roles.',
    verificationStatus: 'verified',
    verificationSource: 'Verified YouTube Watch ID',
  },
];

// Curated Industry Practitioner Creators & Channel Search Resources across ALL Engineering Disciplines.
// Because specific individual video watch IDs were not directly resolved without a live YouTube API key,
// these are strictly labeled verificationStatus: 'unverified' (channel/topic search links) until verified live via YouTube Data API v3 or oEmbed.
const CURATED_PRACTITIONER_CATALOG = [
  // CS & Software
  {
    id: 'ind-cs-gaurav',
    domains: ['cs-software', 'cs-ai', 'computer-science-software'],
    creatorName: 'Gaurav Sen',
    creatorCredential: 'Ex-Directi / Uber Senior Engineer & System Design Practitioner (India)',
    creatorRegion: 'India',
    sourceTier: 'industry_practitioner',
    videoTitle: 'System Design: Consistent Hashing, Load Balancing & Distributed Scaling',
    searchQuery: 'Gaurav Sen system design consistent hashing',
    videoUrl: 'https://www.youtube.com/results?search_query=Gaurav+Sen+system+design+consistent+hashing',
    language: 'English',
    difficulty: 'Intermediate → Advanced',
    skillsCovered: ['Distributed Systems', 'Caching', 'Sharding', 'System Design Interviews'],
    whyRecommended: 'Explains trade-offs from first principles as practiced in Indian & global product engineering interviews.',
    industryRelevance: 'Directly maps to SDE-1 / SDE-2 system design rounds.',
  },
  {
    id: 'ind-cs-hussein',
    domains: ['cs-software', 'computer-science-software'],
    creatorName: 'Hussein Nasser',
    creatorCredential: 'Principal Software Engineer & Database/Networking Specialist',
    creatorRegion: 'International',
    sourceTier: 'industry_practitioner',
    videoTitle: 'Database Indexing Internals, ACID Isolation & HTTP/TCP Deep Dive',
    searchQuery: 'Hussein Nasser database indexing isolation postgres',
    videoUrl: 'https://www.youtube.com/results?search_query=Hussein+Nasser+database+indexing+isolation+postgres',
    language: 'English',
    difficulty: 'Intermediate → Advanced',
    skillsCovered: ['PostgreSQL Internals', 'B+ Trees', 'TCP/TLS', 'Reverse Proxies'],
    whyRecommended: 'Goes beneath ORMs and high-level diagrams to show real packet & database page behavior.',
    industryRelevance: 'Critical for debugging slow queries and tail latency in production backends.',
  },
  {
    id: 'ind-cs-bytebytego',
    domains: ['cs-software', 'computer-science-software'],
    creatorName: 'ByteByteGo (Alex Xu)',
    creatorCredential: 'Former Twitter/Zynga Staff Engineer & Author',
    creatorRegion: 'International',
    sourceTier: 'case_study_creator',
    videoTitle: 'High-Scale Architecture Case Studies (Rate Limiters, Payment Systems, Kafka)',
    searchQuery: 'ByteByteGo rate limiter payment system architecture',
    videoUrl: 'https://www.youtube.com/results?search_query=ByteByteGo+rate+limiter+payment+system+architecture',
    language: 'English',
    difficulty: 'Intermediate',
    skillsCovered: ['High-Level Design', 'Idempotency', 'Message Queues', 'Rate Limiting'],
    whyRecommended: 'Visualizes production architecture workflows concisely.',
    industryRelevance: 'Ideal for structuring architecture discussions clearly in interviews.',
  },

  // Civil Engineering
  {
    id: 'ind-civ-ptscad',
    domains: ['civil-engineering'],
    creatorName: 'PTS CAD Expert',
    creatorCredential: 'Indian Structural & BIM Software Training Specialist',
    creatorRegion: 'India',
    sourceTier: 'tool_expert',
    videoTitle: 'G+2 / G+6 Complete Building Design in ETABS with IS 1893 & IS 456 Codes',
    searchQuery: 'PTS CAD Expert ETABS complete building design IS 1893',
    videoUrl: 'https://www.youtube.com/results?search_query=PTS+CAD+Expert+ETABS+complete+building+design+IS+1893',
    language: 'Hindi / English',
    difficulty: 'Beginner → Intermediate',
    skillsCovered: ['ETABS', 'STAAD.Pro', 'IS 1893 Seismic Loads', 'RC Framing'],
    whyRecommended: 'Walks through complete Indian Standard structural modeling from grid setup to rebar output.',
    industryRelevance: 'Matches day-to-day workflows in Indian structural consultancies.',
  },
  {
    id: 'ind-civ-abid',
    domains: ['civil-engineering'],
    creatorName: 'Structural Design Engineering (Er. Mohd Abid)',
    creatorCredential: 'Practicing Structural Engineer (India)',
    creatorRegion: 'India',
    sourceTier: 'industry_practitioner',
    videoTitle: 'STAAD.Pro & ETABS Seismic/Wind Load Application & Column/Footing Design',
    searchQuery: 'Er Mohd Abid ETABS STAAD Pro seismic wind load',
    videoUrl: 'https://www.youtube.com/results?search_query=Er+Mohd+Abid+ETABS+STAAD+Pro+seismic+wind+load',
    language: 'Hindi',
    difficulty: 'Intermediate',
    skillsCovered: ['IS 875 Wind Loads', 'STAAD.Pro', 'Structural Detailing'],
    whyRecommended: 'Explains practical Indian site and design-office conventions.',
    industryRelevance: 'Bridges college theory and real structural DBR preparation.',
  },
  {
    id: 'ind-civ-balkan',
    domains: ['civil-engineering'],
    creatorName: 'Balkan Architect / Autodesk BIM Practitioners',
    creatorCredential: 'Architect & BIM Specialist',
    creatorRegion: 'International',
    sourceTier: 'tool_expert',
    videoTitle: 'Revit Structural Framing, Parametric Families & Navisworks Clash Coordination',
    searchQuery: 'Revit structural modeling Navisworks clash detection BIM workflow',
    videoUrl: 'https://www.youtube.com/results?search_query=Revit+structural+modeling+Navisworks+clash+detection+BIM+workflow',
    language: 'English',
    difficulty: 'Beginner → Intermediate',
    skillsCovered: ['Revit Structure', 'Navisworks', 'BIM Coordination', 'Schedules'],
    whyRecommended: 'Shows clean parametric family creation and clash coordination workflows.',
    industryRelevance: 'Core skills required for BIM Engineer / VDC Coordinator interviews.',
  },

  // Mechanical Engineering
  {
    id: 'ind-mech-goengineer',
    domains: ['mechanical-engineering'],
    creatorName: 'GoEngineer',
    creatorCredential: 'Certified SOLIDWORKS & Simulation Engineering Team',
    creatorRegion: 'International',
    sourceTier: 'tool_expert',
    videoTitle: 'SOLIDWORKS GD&T, Tolerance Setup & Simulation Convergence Best Practices',
    searchQuery: 'GoEngineer SOLIDWORKS GD&T tolerance setup simulation',
    videoUrl: 'https://www.youtube.com/user/goengineer',
    language: 'English',
    difficulty: 'Intermediate',
    skillsCovered: ['SolidWorks', 'ASME Y14.5 GD&T', 'FEA Meshing', 'Sheet Metal'],
    whyRecommended: 'Delivered by working SolidWorks application engineers solving real customer manufacturing & FEA issues.',
    industryRelevance: 'Reflects actual North American & global mechanical design office standards.',
  },
  {
    id: 'ind-mech-cadcam',
    domains: ['mechanical-engineering'],
    creatorName: 'CAD CAM Tutorial (Mahtab Alam)',
    creatorCredential: 'Mechanical CAD/CAM Educator (India)',
    creatorRegion: 'India',
    sourceTier: 'tool_expert',
    videoTitle: 'SolidWorks Sheet Metal, Gearbox Assemblies & Production Drawings',
    searchQuery: 'CAD CAM Tutorial Mahtab Alam SolidWorks sheet metal assembly',
    videoUrl: 'https://www.youtube.com/results?search_query=CAD+CAM+Tutorial+Mahtab+Alam+SolidWorks+sheet+metal+assembly',
    language: 'English / Hindi',
    difficulty: 'Beginner → Intermediate',
    skillsCovered: ['SolidWorks Assemblies', 'Sheet Metal', 'Manufacturing Drawings'],
    whyRecommended: 'Step-by-step hands-on modeling exercises widely used by Indian mechanical engineers.',
    industryRelevance: 'Builds rapid CAD modeling speed for mechanical design tests.',
  },
  {
    id: 'ind-mech-gdt',
    domains: ['mechanical-engineering'],
    creatorName: 'R. Dean Odell / Practical GD&T & Tolerance Stack-Up Experts',
    creatorCredential: 'ASME GD&T Senior Technologist',
    creatorRegion: 'International',
    sourceTier: 'industry_practitioner',
    videoTitle: 'True Position, MMC Bonus Tolerance & 1D Tolerance Stack-Up Analysis',
    searchQuery: 'GD&T true position MMC bonus tolerance stack up mechanical design',
    videoUrl: 'https://www.youtube.com/results?search_query=GD%26T+true+position+MMC+bonus+tolerance+stack+up+mechanical+design',
    language: 'English',
    difficulty: 'Intermediate → Advanced',
    skillsCovered: ['GD&T', 'Tolerance Stack-Up', 'Datum Selection'],
    whyRecommended: 'Focuses specifically on what manufacturing & design interviewers test on engineering drawings.',
    industryRelevance: 'Top differentiator for fresher Mechanical Design interviews.',
  },

  // Electrical Engineering
  {
    id: 'ind-eee-romero',
    domains: ['electrical-engineering'],
    creatorName: 'Romero Engineering Company',
    creatorCredential: 'Power Systems Protection & Substation Consulting Engineers',
    creatorRegion: 'International',
    sourceTier: 'industry_practitioner',
    videoTitle: 'ETAP Substation Modeling, Short-Circuit & Overcurrent Relay Coordination (TCC)',
    searchQuery: 'Romero Engineering Company ETAP short circuit protection coordination',
    videoUrl: 'https://www.youtube.com/results?search_query=Romero+Engineering+Company+ETAP+short+circuit+protection+coordination',
    language: 'English',
    difficulty: 'Intermediate → Advanced',
    skillsCovered: ['ETAP', 'Load Flow', 'Relay Coordination', 'TCC Curves'],
    whyRecommended: 'Created by practicing power system consultants walking through real 230kV/13.8kV substation and SEL relay models.',
    industryRelevance: 'Rare practical industry insight rarely taught in university power labs.',
  },
  {
    id: 'ind-eee-mindset',
    domains: ['electrical-engineering'],
    creatorName: 'The Engineering Mindset',
    creatorCredential: 'Industrial Electrical & HVAC Engineering Practitioners',
    creatorRegion: 'International',
    sourceTier: 'technical_educator',
    videoTitle: 'Transformers, 3-Phase Motors, VFD Drives & Power Factor Correction',
    searchQuery: 'The Engineering Mindset 3 phase power factor transformer VFD',
    videoUrl: 'https://www.youtube.com/results?search_query=The+Engineering+Mindset+3+phase+power+factor+transformer+VFD',
    language: 'English',
    difficulty: 'Beginner → Intermediate',
    skillsCovered: ['3-Phase Power', 'Transformers', 'Induction Motors', 'Power Factor'],
    whyRecommended: 'Crystal-clear physical animations connecting phasors to real switchgear & motor rooms.',
    industryRelevance: 'Builds strong intuitive answers for core electrical technical interviews.',
  },
  {
    id: 'ind-eee-salutan',
    domains: ['electrical-engineering'],
    creatorName: 'Julius Salutan / Power Projects',
    creatorCredential: 'Power Systems & ETAP Practitioner',
    creatorRegion: 'International',
    sourceTier: 'industry_practitioner',
    videoTitle: 'Load Flow & Relay Coordination Studies in ETAP Step-by-Step',
    searchQuery: 'Julius Salutan ETAP load flow relay coordination',
    videoUrl: 'https://www.youtube.com/results?search_query=Julius+Salutan+ETAP+load+flow+relay+coordination',
    language: 'English',
    difficulty: 'Intermediate',
    skillsCovered: ['ETAP Load Flow', 'IDMT Relay Grading', 'Bus Voltage Studies'],
    whyRecommended: 'Hands-on bus-by-bus walkthroughs verifying fault currents and relay pickup curves.',
    industryRelevance: 'Directly prepares candidates for EPC and utility design roles.',
  },

  // ECE (VLSI + Embedded)
  {
    id: 'ind-ece-phils',
    domains: ['ece', 'electronics-communication'],
    creatorName: "Phil's Lab (Dr. Philip Salmony)",
    creatorCredential: 'Hardware, Mixed-Signal PCB & STM32 Firmware Engineer',
    creatorRegion: 'International',
    sourceTier: 'industry_practitioner',
    videoTitle: 'STM32 4-Layer KiCad PCB Design, USB/Buck Layout & DMA Firmware Bring-Up',
    searchQuery: "Phil's Lab STM32 KiCad PCB design DMA firmware",
    videoUrl: 'https://www.youtube.com/results?search_query=Phil%27s+Lab+STM32+KiCad+PCB+design+DMA+firmware',
    language: 'English',
    difficulty: 'Intermediate → Advanced',
    skillsCovered: ['KiCad', 'STM32', 'Signal Integrity', 'Hardware Bring-Up'],
    whyRecommended: 'Industry-grade hardware + firmware end-to-end engineering from schematic to oscilloscope validation.',
    industryRelevance: 'Gold standard portfolio benchmark for Embedded & PCB Hardware roles.',
  },
  {
    id: 'ind-ece-vlsi-ind',
    domains: ['ece', 'electronics-communication'],
    creatorName: 'VLSI Expert / Inderjeet Singh / ChipVerify Community',
    creatorCredential: 'ASIC/RTL Verification & STA Practitioners (India)',
    creatorRegion: 'India',
    sourceTier: 'industry_practitioner',
    videoTitle: 'Static Timing Analysis (Setup/Hold), CDC Async FIFO & SystemVerilog UVM',
    searchQuery: 'VLSI Static Timing Analysis setup hold CDC async FIFO SystemVerilog',
    videoUrl: 'https://www.youtube.com/results?search_query=VLSI+Static+Timing+Analysis+setup+hold+CDC+async+FIFO+SystemVerilog',
    language: 'English / Hindi',
    difficulty: 'Intermediate → Advanced',
    skillsCovered: ['STA', 'CDC', 'Verilog/SystemVerilog', 'Vivado'],
    whyRecommended: 'Covers the exact timing & RTL design scenarios tested by Qualcomm, TI, NVIDIA, and Intel India.',
    industryRelevance: 'High-impact interview preparation for RTL Design & Verification roles.',
  },

  // Aerospace
  {
    id: 'ind-aero-jozsef',
    domains: ['aerospace-aviation'],
    creatorName: 'József Nagy / Wolf Dynamics',
    creatorCredential: 'CFD Specialists & Aerospace Simulation Practitioners',
    creatorRegion: 'International',
    sourceTier: 'industry_practitioner',
    videoTitle: 'OpenFOAM Airfoil CFD, y+ Boundary Layer Meshing & Turbulence Modeling',
    searchQuery: 'Jozsef Nagy OpenFOAM airfoil y+ turbulence tutorial',
    videoUrl: 'https://www.youtube.com/results?search_query=Jozsef+Nagy+OpenFOAM+airfoil+y%2B+turbulence+tutorial',
    language: 'English',
    difficulty: 'Intermediate → Advanced',
    skillsCovered: ['OpenFOAM', 'y+ Meshing', 'k-omega SST', 'ParaView'],
    whyRecommended: 'Teaches rigorous CFD verification rather than unvalidated pretty color plots.',
    industryRelevance: 'Aligns with aerospace aerodynamicist & CFD validation interviews.',
  },
  {
    id: 'ind-aero-fluent',
    domains: ['aerospace-aviation'],
    creatorName: 'SimScale / Aerospace CFD Practitioners',
    creatorCredential: 'CAE & Aerodynamic Simulation Engineers',
    creatorRegion: 'International',
    sourceTier: 'tool_expert',
    videoTitle: 'ANSYS Fluent NACA 4412 / 0012 Airfoil Lift, Drag & NASA Validation',
    searchQuery: 'ANSYS Fluent NACA 4412 0012 airfoil lift drag validation tutorial',
    videoUrl: 'https://www.youtube.com/results?search_query=ANSYS+Fluent+NACA+4412+0012+airfoil+lift+drag+validation+tutorial',
    language: 'English',
    difficulty: 'Intermediate',
    skillsCovered: ['ANSYS Fluent', 'Airfoil Polars', 'Mesh Convergence'],
    whyRecommended: 'Walks through boundary conditions, angle-of-attack sweeps, and experimental Cp comparison.',
    industryRelevance: 'Essential workflow for Aero-Thermal & Propulsion simulation roles.',
  },

  // Chemical Engineering
  {
    id: 'ind-chem-guy',
    domains: ['chemical-engineering'],
    creatorName: 'Chemical Engineering Guy (Emmanuel)',
    creatorCredential: 'Process Simulation & Plant Design Engineer',
    creatorRegion: 'International',
    sourceTier: 'industry_practitioner',
    videoTitle: 'Aspen Plus RadFrac Distillation & Aspen HYSYS Process Modeling',
    searchQuery: 'Chemical Engineering Guy Aspen Plus RadFrac HYSYS distillation',
    videoUrl: 'https://www.youtube.com/results?search_query=Chemical+Engineering+Guy+Aspen+Plus+RadFrac+HYSYS+distillation',
    language: 'English',
    difficulty: 'Beginner → Intermediate',
    skillsCovered: ['Aspen Plus', 'Aspen HYSYS', 'RadFrac', 'VLE Property Packages'],
    whyRecommended: 'Practical process engineer walkthrough of real plant flowsheets and sensitivity blocks.',
    industryRelevance: 'Directly trains the simulation skills tested by EPCs and chemical majors.',
  },
  {
    id: 'ind-chem-indian',
    domains: ['chemical-engineering'],
    creatorName: 'Chemical Engineering Practicals / Core ChemE (India)',
    creatorCredential: 'Indian Process Plant & Refinery Engineers',
    creatorRegion: 'India',
    sourceTier: 'industry_practitioner',
    videoTitle: 'P&ID Reading, Pump NPSH Cavitation, Heat Exchanger LMTD & HAZOP',
    searchQuery: 'chemical process engineer interview P&ID pump NPSH cavitation HAZOP India',
    videoUrl: 'https://www.youtube.com/results?search_query=chemical+process+engineer+interview+P%26ID+pump+NPSH+cavitation+HAZOP+India',
    language: 'English / Hindi',
    difficulty: 'Intermediate',
    skillsCovered: ['P&IDs', 'Pump NPSH', 'HAZOP', 'Distillation Control'],
    whyRecommended: 'Addresses the exact refinery & EPC fresher interview questions asked in India.',
    industryRelevance: 'Prepares students for Reliance, IOCL, Technip, and L&T Hydrocarbon loops.',
  },
];

// Supplementary Academic References (explicitly secondary—never primary default!)
const SUPPLEMENTARY_ACADEMIC_SOURCES = [
  {
    id: 'acad-nptel',
    domains: ['civil-engineering', 'mechanical-engineering', 'electrical-engineering', 'ece', 'aerospace-aviation', 'chemical-engineering', 'cs-ai', 'cs-software'],
    creatorName: 'NPTEL (IIT / IISc Faculty)',
    creatorCredential: 'Supplementary University Foundation Reference (India)',
    creatorRegion: 'India',
    sourceTier: 'supplementary_academic',
    videoTitle: 'Foundational Engineering Theory & Governing Derivations',
    videoUrl: 'https://nptel.ac.in/',
    language: 'English',
    difficulty: 'Beginner → Advanced',
    skillsCovered: ['Mathematical Derivations', 'First-Principles Theory'],
    whyRecommended: 'Supplementary reference only when deeper formal mathematical proofs are needed alongside industry practitioner guides.',
    industryRelevance: 'Foundational theory supporting applied design.',
    verificationStatus: 'verified',
    verificationSource: 'Official Academic Portal URL',
  },
  {
    id: 'acad-mit-ocw',
    domains: ['cs-ai', 'cs-software', 'mechanical-engineering', 'electrical-engineering', 'ece', 'aerospace-aviation', 'civil-engineering', 'chemical-engineering'],
    creatorName: 'MIT OpenCourseWare',
    creatorCredential: 'Supplementary University Foundation Reference',
    creatorRegion: 'International',
    sourceTier: 'supplementary_academic',
    videoTitle: 'MIT OpenCourseWare Engineering Lecture Notes & Problem Sets',
    videoUrl: 'https://ocw.mit.edu/',
    language: 'English',
    difficulty: 'Intermediate → Advanced',
    skillsCovered: ['Analytical Foundations', 'Classical Derivations'],
    whyRecommended: 'Supplementary academic depth when revising underlying physics or algorithms.',
    industryRelevance: 'Reinforces theoretical derivations behind industry tools.',
    verificationStatus: 'verified',
    verificationSource: 'Official Academic Portal URL',
  },
  {
    id: 'acad-learncheme',
    domains: ['chemical-engineering'],
    creatorName: 'LearnChemE (CU Boulder)',
    creatorCredential: 'Supplementary Chemical Engineering Screencasts',
    creatorRegion: 'International',
    sourceTier: 'supplementary_academic',
    videoTitle: 'McCabe-Thiele, VLE & Reaction Engineering Visual Screencasts',
    videoUrl: 'https://learncheme.com/',
    language: 'English',
    difficulty: 'Beginner → Intermediate',
    skillsCovered: ['McCabe-Thiele', 'Thermodynamics', 'Transport Phenomena'],
    whyRecommended: 'Supplementary conceptual animations for VLE and separation theory.',
    industryRelevance: 'Supports Aspen/DWSIM simulation intuition.',
    verificationStatus: 'verified',
    verificationSource: 'Official Academic Portal URL',
  },
];

function parseIsoDuration(iso) {
  const m = String(iso || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 'Video';
  const h = Number(m[1] || 0);
  const min = Number(m[2] || 0);
  const s = Number(m[3] || 0);
  if (h > 0) return `${h}h ${min}m`;
  if (min > 0) return `${min}m ${s}s`;
  return `${s}s`;
}

export async function fetchYouTubeApiVideosIfConfigured({ query, roleTitle, domainName, db }) {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) return [];

  const cacheKey = `ytapi::${query.toLowerCase().trim()}`;
  if (db) {
    const cached = db
      .prepare('SELECT payload_json, fetched_at FROM youtube_resource_cache WHERE cache_key = ?')
      .get(cacheKey);
    if (cached) {
      const ageHours = (Date.now() - new Date(cached.fetched_at).getTime()) / (1000 * 60 * 60);
      if (ageHours < 24) {
        try {
          return JSON.parse(cached.payload_json);
        } catch {
          // ignore corrupted cache
        }
      }
    }
  }

  try {
    const searchUrl = new URL('https://www.googleapis.com/youtube/v3/search');
    searchUrl.searchParams.set('part', 'snippet');
    searchUrl.searchParams.set('type', 'video');
    searchUrl.searchParams.set('maxResults', '5');
    searchUrl.searchParams.set('q', `${query} practical engineering tutorial`);
    searchUrl.searchParams.set('relevanceLanguage', 'en');
    searchUrl.searchParams.set('key', apiKey);

    const searchRes = await fetch(searchUrl.toString());
    if (!searchRes.ok) return [];
    const searchData = await searchRes.json();
    const items = Array.isArray(searchData.items) ? searchData.items : [];
    const ids = items.map((it) => it.id?.videoId).filter(Boolean);
    if (!ids.length) return [];

    const detailsUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
    detailsUrl.searchParams.set('part', 'snippet,contentDetails,statistics');
    detailsUrl.searchParams.set('id', ids.join(','));
    detailsUrl.searchParams.set('key', apiKey);

    const detailsRes = await fetch(detailsUrl.toString());
    const detailsData = detailsRes.ok ? await detailsRes.json() : { items: [] };
    const detailsById = {};
    for (const d of detailsData.items || []) {
      detailsById[d.id] = d;
    }

    const mapped = items
      .filter((it) => it.id?.videoId)
      .map((it) => {
        const vid = it.id.videoId;
        const det = detailsById[vid];
        const sn = det?.snippet || it.snippet || {};
        return {
          id: `yt-live-${vid}`,
          creatorName: sn.channelTitle || 'YouTube Creator',
          creatorCredential: 'Live YouTube Data API v3 Result (Verify channel industry background)',
          creatorRegion: 'International / Global',
          sourceTier: 'industry_practitioner',
          videoTitle: sn.title || 'Untitled Video',
          videoId: vid,
          videoUrl: `https://www.youtube.com/watch?v=${vid}`,
          thumbnailUrl: sn.thumbnails?.high?.url || sn.thumbnails?.medium?.url || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
          language: sn.defaultAudioLanguage || 'English',
          duration: parseIsoDuration(det?.contentDetails?.duration),
          difficulty: 'Intermediate',
          skillsCovered: [roleTitle, domainName].filter(Boolean),
          whyRecommended: `Matched live for "${query}" via YouTube Data API v3.`,
          industryRelevance: `Practical walkthrough relevant to ${roleTitle || domainName}.`,
          verificationStatus: 'verified',
          verificationSource: 'YouTube Data API v3',
        };
      });

    if (db && mapped.length > 0) {
      db.prepare(`
        INSERT INTO youtube_resource_cache (cache_key, payload_json, fetched_at)
        VALUES (?, ?, ?)
        ON CONFLICT(cache_key) DO UPDATE SET payload_json = excluded.payload_json, fetched_at = excluded.fetched_at
      `).run(cacheKey, JSON.stringify(mapped), new Date().toISOString());
    }
    return mapped;
  } catch {
    return [];
  }
}

export async function verifyYouTubeUrlLive(videoUrl) {
  const cleanUrl = String(videoUrl || '').trim();
  if (!cleanUrl.startsWith('https://www.youtube.com/watch') && !cleanUrl.startsWith('https://youtu.be/')) {
    return {
      verified: false,
      status: 'unverified',
      reason: 'Only direct YouTube video URLs (youtube.com/watch?v=... or youtu.be/...) can be individually verified via oEmbed.',
    };
  }
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(cleanUrl)}&format=json`;
    const res = await fetch(oembedUrl);
    if (!res.ok) {
      return {
        verified: false,
        status: 'unverified',
        reason: `YouTube oEmbed returned HTTP ${res.status}. Video may be unavailable or private.`,
      };
    }
    const data = await res.json();
    return {
      verified: true,
      status: 'verified',
      title: data.title,
      authorName: data.author_name,
      thumbnailUrl: data.thumbnail_url,
      verificationSource: 'YouTube oEmbed Live Check',
    };
  } catch {
    return {
      verified: false,
      status: 'unverified',
      reason: 'Server cannot reach youtube.com (offline or sandboxed network). Kept honestly labeled as unverified.',
    };
  }
}

export async function getIndustryResourcesForRole({ roleProfile, topicTitle = '', db }) {
  const slug = roleProfile.domainSlug;
  const roleId = roleProfile.roleId;

  const verifiedMatches = VERIFIED_WATCH_VIDEOS.filter(
    (v) => v.roleIds.includes(roleId) || v.domains.includes(slug)
  );

  const practitionerMatches = CURATED_PRACTITIONER_CATALOG.filter((c) =>
    c.domains.includes(slug)
  ).map((c) => ({
    ...c,
    videoId: null,
    thumbnailUrl: null,
    duration: 'Channel / Topic Playlist',
    verificationStatus: 'unverified',
    verificationSource: 'Curated Practitioner Search (Pending YouTube Data API v3 Watch ID)',
  }));

  const searchTopic = topicTitle || roleProfile.roleTitle;
  const liveApiResults = await fetchYouTubeApiVideosIfConfigured({
    query: `${roleProfile.roleTitle} ${searchTopic}`,
    roleTitle: roleProfile.roleTitle,
    domainName: roleProfile.domainName,
    db,
  });

  const primaryIndustryResources = [
    ...liveApiResults,
    ...verifiedMatches,
    ...practitionerMatches,
  ];

  const supplementaryAcademic = SUPPLEMENTARY_ACADEMIC_SOURCES.filter((a) =>
    a.domains.includes(slug)
  );

  return {
    roleId,
    roleTitle: roleProfile.roleTitle,
    youtubeApiConfigured: Boolean(process.env.YOUTUBE_API_KEY),
    primaryIndustryResources,
    supplementaryAcademicResources: supplementaryAcademic,
  };
}
