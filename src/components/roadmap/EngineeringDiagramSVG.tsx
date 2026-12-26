import React from 'react';

interface EngineeringDiagramSVGProps {
  diagramType: string;
  title: string;
  caption: string;
  annotations: string[];
}

export const EngineeringDiagramSVG: React.FC<EngineeringDiagramSVGProps> = ({
  diagramType,
  title,
  caption,
  annotations,
}) => {
  const renderSvgContent = () => {
    switch (diagramType) {
      case 'civil_bmd_sfd':
      case 'civil_seismic_frame':
        return (
          <svg viewBox="0 0 680 260" className="w-full h-auto" role="img" aria-label={title}>
            {/* Left: Beam, SFD, BMD */}
            <text x="20" y="22" fontSize="11" fontWeight="700" fill="#1E3A5F">BEAM → SFD → BMD (w kN/m)</text>
            {/* Beam with UDL */}
            <line x1="35" y1="62" x2="310" y2="62" stroke="#1E293B" strokeWidth="3" />
            <polygon points="35,62 27,76 43,76" fill="none" stroke="#1E293B" strokeWidth="1.8" />
            <polygon points="310,62 302,76 318,76" fill="none" stroke="#1E293B" strokeWidth="1.8" />
            {[55, 85, 115, 145, 175, 205, 235, 265, 295].map((x) => (
              <g key={x}>
                <line x1={x} y1="36" x2={x} y2="57" stroke="#B91C1C" strokeWidth="1.4" />
                <polygon points={`${x},59 ${x - 3},53 ${x + 3},53`} fill="#B91C1C" />
              </g>
            ))}
            <line x1="55" y1="36" x2="295" y2="36" stroke="#B91C1C" strokeWidth="1.5" />

            {/* SFD */}
            <line x1="35" y1="125" x2="310" y2="125" stroke="#64748B" strokeWidth="1" strokeDasharray="4 3" />
            <polygon points="35,125 35,95 172.5,125 310,155 310,125" fill="rgba(59,130,246,0.16)" stroke="#2563EB" strokeWidth="2" />
            <text x="40" y="106" fontSize="10" fill="#1D4ED8">+wL/2</text>
            <text x="275" y="149" fontSize="10" fill="#1D4ED8">-wL/2</text>
            <text x="148" y="118" fontSize="9.5" fill="#475569">V=0 (M_max)</text>

            {/* BMD */}
            <line x1="35" y1="190" x2="310" y2="190" stroke="#64748B" strokeWidth="1" strokeDasharray="4 3" />
            <path d="M 35 190 Q 172.5 268 310 190" fill="rgba(16,185,129,0.15)" stroke="#059669" strokeWidth="2.2" />
            <text x="142" y="242" fontSize="10.5" fontWeight="700" fill="#047857">M_max = wL²/8</text>

            {/* Divider */}
            <line x1="352" y1="18" x2="352" y2="245" stroke="#CBD5E1" strokeWidth="1" strokeDasharray="4 4" />

            {/* Right: IS 456 RC Section & Stress Block */}
            <text x="372" y="22" fontSize="11" fontWeight="700" fill="#1E3A5F">IS 456 STRAIN &amp; STRESS BLOCK</text>
            <rect x="378" y="45" width="76" height="175" fill="rgba(148,163,184,0.14)" stroke="#1E293B" strokeWidth="2" />
            <line x1="370" y1="115" x2="462" y2="115" stroke="#0F766E" strokeWidth="1.2" strokeDasharray="3 2" />
            <text x="454" y="110" fontSize="9.5" fill="#0F766E">N.A. (x_u)</text>
            <circle cx="395" cy="202" r="4.5" fill="#B91C1C" />
            <circle cx="416" cy="202" r="4.5" fill="#B91C1C" />
            <circle cx="437" cy="202" r="4.5" fill="#B91C1C" />
            <text x="392" y="236" fontSize="10" fill="#991B1B">A_st (0.87 f_y)</text>

            {/* Strain triangle */}
            <line x1="505" y1="45" x2="505" y2="202" stroke="#475569" strokeWidth="1.2" />
            <polygon points="505,45 550,45 505,115 478,202 505,202" fill="rgba(234,179,8,0.15)" stroke="#B45309" strokeWidth="1.8" />
            <text x="515" y="42" fontSize="9.5" fill="#92400E">0.0035</text>

            {/* Stress block */}
            <path d="M 595 45 L 642 45 L 642 75 Q 642 100 595 115 Z" fill="rgba(37,99,235,0.16)" stroke="#1D4ED8" strokeWidth="1.8" />
            <text x="588" y="38" fontSize="9.5" fill="#1D4ED8">0.446 f_ck</text>
            <line x1="595" y1="75" x2="660" y2="75" stroke="#1D4ED8" strokeWidth="1.5" />
            <text x="600" y="90" fontSize="9.5" fill="#1E3A5F">C_u = 0.36 f_ck b x_u</text>
            <line x1="595" y1="202" x2="655" y2="202" stroke="#B91C1C" strokeWidth="1.8" />
            <text x="600" y="196" fontSize="9.5" fill="#B91C1C">T_u = 0.87 f_y A_st</text>
          </svg>
        );

      case 'mech_stress_goodman':
      case 'mech_gdt_frame':
        return (
          <svg viewBox="0 0 680 250" className="w-full h-auto" role="img" aria-label={title}>
            <text x="20" y="22" fontSize="11" fontWeight="700" fill="#1E3A5F">MOHR’S CIRCLE (σ + τ)</text>
            <line x1="30" y1="135" x2="310" y2="135" stroke="#475569" strokeWidth="1.3" />
            <line x1="115" y1="38" x2="115" y2="228" stroke="#475569" strokeWidth="1.3" />
            <circle cx="170" cy="135" r="68" fill="rgba(37,99,235,0.08)" stroke="#1D4ED8" strokeWidth="2.2" />
            <line x1="122" y1="86" x2="218" y2="184" stroke="#B91C1C" strokeWidth="1.8" />
            <circle cx="238" cy="135" r="3.5" fill="#059669" />
            <circle cx="102" cy="135" r="3.5" fill="#059669" />
            <text x="243" y="131" fontSize="10" fill="#047857">σ_1</text>
            <text x="84" y="131" fontSize="10" fill="#047857">σ_2</text>
            <text x="174" y="61" fontSize="10" fill="#1D4ED8">τ_max = R</text>
            <text x="292" y="149" fontSize="10" fill="#475569">σ</text>
            <text x="120" y="46" fontSize="10" fill="#475569">τ</text>

            <line x1="340" y1="18" x2="340" y2="235" stroke="#CBD5E1" strokeWidth="1" strokeDasharray="4 4" />

            <text x="364" y="22" fontSize="11" fontWeight="700" fill="#1E3A5F">MODIFIED GOODMAN FATIGUE ENVELOPE</text>
            <line x1="395" y1="210" x2="645" y2="210" stroke="#1E293B" strokeWidth="1.6" />
            <line x1="395" y1="45" x2="395" y2="210" stroke="#1E293B" strokeWidth="1.6" />
            {/* Goodman line */}
            <polygon points="395,210 395,82 615,210" fill="rgba(16,185,129,0.14)" stroke="#059669" strokeWidth="2.2" />
            {/* Yield Langer line */}
            <line x1="395" y1="58" x2="555" y2="210" stroke="#D97706" strokeWidth="1.8" strokeDasharray="5 3" />
            <text x="366" y="86" fontSize="10" fontWeight="700" fill="#047857">S_e</text>
            <text x="366" y="62" fontSize="10" fill="#B45309">S_y</text>
            <text x="606" y="224" fontSize="10" fontWeight="700" fill="#047857">S_ut</text>
            <text x="485" y="226" fontSize="10" fill="#475569">Mean Stress σ_m′</text>
            <text x="425" y="168" fontSize="10.5" fontWeight="700" fill="#065F46">Safe Infinite Life</text>
          </svg>
        );

      case 'eee_phasor_fault':
      case 'eee_tcc_curve':
        return (
          <svg viewBox="0 0 680 250" className="w-full h-auto" role="img" aria-label={title}>
            <text x="20" y="22" fontSize="11" fontWeight="700" fill="#1E3A5F">3-PHASE PHASORS &amp; POWER TRIANGLE</text>
            <circle cx="130" cy="130" r="68" fill="none" stroke="#CBD5E1" strokeWidth="1.2" strokeDasharray="3 3" />
            <line x1="130" y1="130" x2="196" y2="130" stroke="#B91C1C" strokeWidth="2.2" />
            <line x1="130" y1="130" x2="96" y2="71" stroke="#2563EB" strokeWidth="2.2" />
            <line x1="130" y1="130" x2="96" y2="189" stroke="#059669" strokeWidth="2.2" />
            <text x="201" y="133" fontSize="10" fontWeight="700" fill="#B91C1C">V_a ∠0°</text>
            <text x="64" y="66" fontSize="10" fontWeight="700" fill="#2563EB">V_c ∠+120°</text>
            <text x="64" y="203" fontSize="10" fontWeight="700" fill="#059669">V_b ∠-120°</text>

            {/* Power Triangle */}
            <polygon points="235,195 335,195 335,120" fill="rgba(59,130,246,0.12)" stroke="#1D4ED8" strokeWidth="2" />
            <text x="275" y="210" fontSize="10" fill="#1E293B">P (kW)</text>
            <text x="340" y="160" fontSize="10" fill="#B91C1C">Q (kVAR)</text>
            <text x="260" y="150" fontSize="10" fontWeight="700" fill="#1D4ED8">S (kVA)</text>

            <line x1="390" y1="18" x2="390" y2="235" stroke="#CBD5E1" strokeWidth="1" strokeDasharray="4 4" />

            <text x="410" y="22" fontSize="11" fontWeight="700" fill="#1E3A5F">RELAY COORDINATION (TCC LOG-LOG)</text>
            <line x1="425" y1="205" x2="650" y2="205" stroke="#1E293B" strokeWidth="1.5" />
            <line x1="425" y1="42" x2="425" y2="205" stroke="#1E293B" strokeWidth="1.5" />
            <path d="M 455 62 Q 485 155 590 185 L 590 202" fill="none" stroke="#059669" strokeWidth="2.3" />
            <path d="M 480 48 Q 515 128 630 158 L 630 202" fill="none" stroke="#2563EB" strokeWidth="2.3" />
            <line x1="560" y1="152" x2="560" y2="177" stroke="#B91C1C" strokeWidth="2" />
            <text x="565" y="168" fontSize="9.5" fontWeight="700" fill="#B91C1C">CTI ≈ 0.30s</text>
            <text x="458" y="198" fontSize="9.5" fill="#047857">Feeder (51/50)</text>
            <text x="550" y="118" fontSize="9.5" fill="#1D4ED8">Incomer (51)</text>
          </svg>
        );

      case 'ece_sta_timing':
      case 'ece_async_fifo':
      case 'ece_embedded_memory':
      case 'ece_rtos_i2c':
        return (
          <svg viewBox="0 0 680 250" className="w-full h-auto" role="img" aria-label={title}>
            <text x="20" y="22" fontSize="11" fontWeight="700" fill="#1E3A5F">DIGITAL TIMING, SETUP / HOLD &amp; CLOCK SKEW</text>
            {/* Launch FF -> Comb -> Capture FF */}
            <rect x="35" y="48" width="60" height="54" rx="5" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.8" />
            <text x="50" y="72" fontSize="10.5" fontWeight="700" fill="#1E3A5F">FF1</text>
            <text x="45" y="88" fontSize="9" fill="#475569">T_cq</text>

            <line x1="95" y1="70" x2="145" y2="70" stroke="#1E293B" strokeWidth="1.8" />
            <rect x="145" y="50" width="95" height="44" rx="8" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.8" />
            <text x="163" y="76" fontSize="10" fontWeight="700" fill="#92400E">T_comb</text>
            <line x1="240" y1="70" x2="290" y2="70" stroke="#1E293B" strokeWidth="1.8" />

            <rect x="290" y="48" width="60" height="54" rx="5" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.8" />
            <text x="305" y="72" fontSize="10.5" fontWeight="700" fill="#1E3A5F">FF2</text>
            <text x="297" y="88" fontSize="9" fill="#475569">T_su/hd</text>

            {/* Clocks */}
            <polyline points="20,145 55,145 55,120 115,120 115,145 175,145 175,120 235,120 235,145 340,145" fill="none" stroke="#059669" strokeWidth="2" />
            <text x="16" y="136" fontSize="9" fontWeight="700" fill="#047857">CLK1</text>
            <polyline points="20,190 68,190 68,165 128,165 128,190 188,190 188,165 248,165 248,190 340,190" fill="none" stroke="#2563EB" strokeWidth="2" />
            <text x="16" y="182" fontSize="9" fontWeight="700" fill="#1D4ED8">CLK2</text>

            <line x1="55" y1="115" x2="55" y2="210" stroke="#94A3B8" strokeDasharray="3 2" />
            <line x1="68" y1="160" x2="68" y2="210" stroke="#B91C1C" strokeDasharray="3 2" />
            <text x="56" y="222" fontSize="9.5" fontWeight="700" fill="#B91C1C">T_skew</text>

            <line x1="380" y1="18" x2="380" y2="235" stroke="#CBD5E1" strokeWidth="1" strokeDasharray="4 4" />

            {/* Right: Timing Equations & Async FIFO */}
            <text x="400" y="22" fontSize="11" fontWeight="700" fill="#1E3A5F">VERIFICATION BOUNDARIES</text>
            <rect x="402" y="42" width="255" height="68" rx="10" fill="rgba(16,185,129,0.10)" stroke="#059669" strokeWidth="1.5" />
            <text x="415" y="62" fontSize="10" fontWeight="700" fill="#065F46">Setup Check (Next Edge):</text>
            <text x="415" y="80" fontSize="9.5" fill="#1E293B">T_clk + T_skew ≥ T_cq + T_comb + T_su</text>
            <text x="415" y="96" fontSize="9" fill="#475569">→ Fix: Pipeline or slow clock</text>

            <rect x="402" y="126" width="255" height="72" rx="10" fill="rgba(220,38,38,0.08)" stroke="#B91C1C" strokeWidth="1.5" />
            <text x="415" y="146" fontSize="10" fontWeight="700" fill="#991B1B">Hold Check (Same Edge):</text>
            <text x="415" y="164" fontSize="9.5" fill="#1E293B">T_cq,min + T_comb,min ≥ T_hd + T_skew</text>
            <text x="415" y="182" fontSize="9" fill="#991B1B">→ Freq-independent! Insert delay buffers</text>
          </svg>
        );

      case 'aero_airfoil_polar':
      case 'aero_nozzle_mach':
        return (
          <svg viewBox="0 0 680 250" className="w-full h-auto" role="img" aria-label={title}>
            <text x="20" y="22" fontSize="11" fontWeight="700" fill="#1E3A5F">AIRFOIL PRESSURE &amp; BOUNDARY LAYER</text>
            {/* Airfoil shape */}
            <path d="M 45 140 C 75 95, 175 102, 290 138 C 195 152, 85 156, 45 140 Z" fill="rgba(59,130,246,0.16)" stroke="#1D4ED8" strokeWidth="2.2" />
            {/* Streamlines */}
            <path d="M 15 112 Q 120 72 300 118" fill="none" stroke="#059669" strokeWidth="1.4" />
            <path d="M 15 168 Q 140 176 300 160" fill="none" stroke="#059669" strokeWidth="1.4" />
            <text x="95" y="76" fontSize="9.5" fontWeight="700" fill="#B91C1C">Suction Peak (-Cp_min)</text>
            <text x="195" y="110" fontSize="9" fill="#92400E">Adverse ∂p/∂x &gt; 0</text>
            <text x="120" y="198" fontSize="10" fill="#1E3A5F">L = ½ ρ V² S C_L</text>

            <line x1="345" y1="18" x2="345" y2="235" stroke="#CBD5E1" strokeWidth="1" strokeDasharray="4 4" />

            <text x="368" y="22" fontSize="11" fontWeight="700" fill="#1E3A5F">DRAG CROSSOVER (L/D)_max</text>
            <line x1="395" y1="205" x2="645" y2="205" stroke="#1E293B" strokeWidth="1.5" />
            <line x1="395" y1="45" x2="395" y2="205" stroke="#1E293B" strokeWidth="1.5" />
            {/* Parasitic ~ V^2 */}
            <path d="M 410 198 Q 520 185 630 85" fill="none" stroke="#2563EB" strokeWidth="2" />
            {/* Induced ~ 1/V^2 */}
            <path d="M 415 65 Q 470 175 630 198" fill="none" stroke="#D97706" strokeWidth="2" />
            {/* Total Drag */}
            <path d="M 422 52 Q 505 162 630 70" fill="none" stroke="#B91C1C" strokeWidth="2.4" />
            <circle cx="502" cy="148" r="4" fill="#059669" />
            <text x="510" y="150" fontSize="9.5" fontWeight="700" fill="#047857">C_D0 = C_Di ((L/D)_max)</text>
            <text x="580" y="75" fontSize="9.5" fill="#1D4ED8">Parasitic</text>
            <text x="422" y="102" fontSize="9.5" fill="#B45309">Induced</text>
            <text x="500" y="224" fontSize="10" fill="#475569">Airspeed V</text>
          </svg>
        );

      case 'chem_pfd_mccabe':
      case 'chem_pump_npsh':
        return (
          <svg viewBox="0 0 680 250" className="w-full h-auto" role="img" aria-label={title}>
            <text x="20" y="22" fontSize="11" fontWeight="700" fill="#1E3A5F">DISTILLATION PFD</text>
            {/* Column */}
            <rect x="115" y="55" width="48" height="145" rx="22" fill="rgba(59,130,246,0.1)" stroke="#1E293B" strokeWidth="2" />
            {/* Feed */}
            <line x1="32" y1="128" x2="115" y2="128" stroke="#059669" strokeWidth="2" />
            <text x="34" y="120" fontSize="9.5" fontWeight="700" fill="#047857">Feed (F, z_F)</text>
            {/* Condenser & Reflux */}
            <polyline points="139,55 139,35 225,35 225,52" fill="none" stroke="#1E293B" strokeWidth="1.8" />
            <circle cx="225" cy="65" r="14" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.8" />
            <text x="219" y="69" fontSize="10" fontWeight="700" fill="#1D4ED8">C</text>
            <line x1="225" y1="79" x2="225" y2="100" stroke="#1E293B" strokeWidth="1.6" />
            <line x1="225" y1="100" x2="163" y2="100" stroke="#2563EB" strokeWidth="1.8" />
            <text x="175" y="94" fontSize="9" fill="#1D4ED8">Reflux L</text>
            <line x1="225" y1="100" x2="295" y2="100" stroke="#1E293B" strokeWidth="1.8" />
            <text x="255" y="94" fontSize="9.5" fontWeight="700" fill="#1E3A5F">D, x_D</text>

            {/* Reboiler */}
            <polyline points="139,200 139,225 225,225" fill="none" stroke="#1E293B" strokeWidth="1.8" />
            <circle cx="225" cy="212" r="13" fill="#FEF3C7" stroke="#B91C1C" strokeWidth="1.8" />
            <text x="220" y="216" fontSize="10" fontWeight="700" fill="#B91C1C">R</text>
            <line x1="238" y1="212" x2="295" y2="212" stroke="#1E293B" strokeWidth="1.8" />
            <text x="255" y="206" fontSize="9.5" fontWeight="700" fill="#991B1B">B, x_B</text>

            <line x1="332" y1="18" x2="332" y2="235" stroke="#CBD5E1" strokeWidth="1" strokeDasharray="4 4" />

            <text x="355" y="22" fontSize="11" fontWeight="700" fill="#1E3A5F">McCABE-THIELE x-y STAGES</text>
            <rect x="395" y="42" width="175" height="175" fill="none" stroke="#1E293B" strokeWidth="1.6" />
            {/* 45 deg y=x */}
            <line x1="395" y1="217" x2="570" y2="42" stroke="#64748B" strokeWidth="1.4" strokeDasharray="4 3" />
            {/* VLE curve */}
            <path d="M 395 217 Q 435 72 570 42" fill="none" stroke="#2563EB" strokeWidth="2.2" />
            {/* Operating lines */}
            <line x1="558" y1="54" x2="465" y2="115" stroke="#059669" strokeWidth="2" />
            <line x1="408" y1="204" x2="465" y2="115" stroke="#B91C1C" strokeWidth="2" />
            {/* Stage steps */}
            <polyline points="558,54 510,54 510,85 465,85 465,115 432,115 432,165 408,165" fill="none" stroke="#1E293B" strokeWidth="1.5" />
            <text x="580" y="74" fontSize="9.5" fill="#047857">Slope R/(R+1)</text>
            <text x="580" y="96" fontSize="9.5" fill="#1D4ED8">VLE Curve y*(x)</text>
            <text x="580" y="118" fontSize="9.5" fill="#991B1B">Stripping Line</text>
          </svg>
        );

      default:
        // CS / AI Architecture & Attention Diagram
        return (
          <svg viewBox="0 0 680 250" className="w-full h-auto" role="img" aria-label={title}>
            <text x="20" y="22" fontSize="11" fontWeight="700" fill="#1E3A5F">SCALED DOT-PRODUCT ATTENTION &amp; KV-CACHE FLOW</text>
            {['Q [B,H,1,d]', 'K_cache [B,H_kv,S,d]', 'V_cache [B,H_kv,S,d]'].map((lbl, idx) => (
              <g key={lbl}>
                <rect x={35 + idx * 145} y="44" width="125" height="36" rx="8" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.6" />
                <text x={45 + idx * 145} y="66" fontSize="10" fontWeight="700" fill="#1E3A5F">{lbl}</text>
              </g>
            ))}
            <line x1="97" y1="80" x2="170" y2="112" stroke="#1E293B" strokeWidth="1.6" />
            <line x1="242" y1="80" x2="170" y2="112" stroke="#1E293B" strokeWidth="1.6" />
            <rect x="85" y="112" width="180" height="36" rx="8" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.8" />
            <text x="102" y="134" fontSize="10.5" fontWeight="700" fill="#92400E">MatMul(Q, K^T) / √d_k</text>

            <line x1="175" y1="148" x2="175" y2="172" stroke="#1E293B" strokeWidth="1.6" />
            <rect x="85" y="172" width="180" height="34" rx="8" fill="rgba(16,185,129,0.14)" stroke="#059669" strokeWidth="1.8" />
            <text x="102" y="193" fontSize="10.5" fontWeight="700" fill="#065F46">Causal Mask + Softmax</text>

            <line x1="265" y1="189" x2="365" y2="189" stroke="#1E293B" strokeWidth="1.8" />
            <line x1="387" y1="80" x2="387" y2="172" stroke="#1E293B" strokeWidth="1.6" />
            <rect x="365" y="170" width="160" height="38" rx="8" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.8" />
            <text x="383" y="193" fontSize="10.5" fontWeight="700" fill="#1E3A5F">Weights × V → Output</text>

            <rect x="545" y="44" width="115" height="164" rx="10" fill="rgba(220,38,38,0.07)" stroke="#B91C1C" strokeWidth="1.5" />
            <text x="556" y="68" fontSize="10" fontWeight="700" fill="#991B1B">VRAM Budget</text>
            <text x="556" y="92" fontSize="9.5" fill="#1E293B">2·L·H_kv·d_k·S</text>
            <text x="556" y="114" fontSize="9" fill="#475569">GQA cuts KV 4x</text>
            <text x="556" y="136" fontSize="9" fill="#475569">Var(QK^T/√d_k)=1</text>
          </svg>
        );
    }
  };

  return (
    <div className="rounded-2xl border-2 border-[#C7D2E0] bg-[#FAFBFD] p-4 space-y-2.5 shadow-inner text-[#1E293B]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE4EE] pb-2">
        <span className="font-mono-tech text-[11.5px] font-bold uppercase tracking-wider text-[#1E3A5F]">
          Fig. Engineering Sketch — {title}
        </span>
        <div className="flex flex-wrap gap-1.5">
          {annotations.slice(0, 4).map((ann) => (
            <span
              key={ann}
              className="px-2 py-0.5 rounded-md text-[10.5px] font-mono-tech bg-[#EEF3FA] text-[#1E3A5F] border border-[#CBD7E6]"
            >
              {ann}
            </span>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto">{renderSvgContent()}</div>
      <p className="text-[12px] italic text-[#475569]">{caption}</p>
    </div>
  );
};
