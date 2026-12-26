// Handwritten Advanced Notes Engine (Multidisciplinary, Domain-Specific)
// Produces rich handwritten notebook-style study sheets, derivations, worked numericals,
// custom SVG engineering diagram blueprints, and topic verification quizzes.

const TOPIC_NOTES_BANK = {
  // ==================== AI/ML & CS ====================
  'top-aiml-grad': {
    notebookStyle: 'engineering_grid',
    notebookTab: 'CS & AI · Optimization Notebook',
    estimatedReadMinutes: 18,
    highlightedDefinitions: [
      { term: 'Convexity (f(tx+(1-t)y) <= tf(x)+(1-t)y)', definition: 'Guarantees every local minimum is a global minimum; Hessian H = ∇²f is positive semidefinite (PSD) everywhere.', color: 'yellow' },
      { term: 'Condition Number κ(H) = λ_max / λ_min', definition: 'Measures valley elongation. When κ >> 1, vanilla gradient descent zig-zags across steep walls while crawling along the flat valley.', color: 'olive' },
      { term: 'L1 vs L2 Geometry', definition: 'L1 diamond constraint corners lie on coordinate axes → exact zero weights (feature selection). L2 hypersphere shrinks correlated weights smoothly.', color: 'coral' },
    ],
    fundamentalsToAdvanced: [
      {
        heading: '1. First Principles: Steepest Descent as Local Quadratic Approximation',
        body: 'In gradient descent, w_{t+1} = w_t - η ∇L(w_t) is not an arbitrary heuristic—it is the exact minimizer of the first-order Taylor expansion plus an isotropic L2 trust-region penalty: min_w L(w_t) + ∇L(w_t)^T(w - w_t) + (1/2η)||w - w_t||_2^2. If η > 2/L_smooth (where L_smooth = λ_max(H)), updates overshoot the parabola and diverge.',
      },
      {
        heading: '2. Why Momentum & Adam Beat Vanilla SGD on Ill-Conditioned Surfaces',
        body: 'Real neural loss landscapes have Hessian eigenvalue ratios κ > 10^4. Momentum (v_t = βv_{t-1} + ∇L) cancels oscillating perpendicular components while accumulating velocity along low-curvature directions. Adam adapts step size per coordinate via second-moment EMA (v̂_t), acting as a diagonal preconditioner √(diag(H)^-1).',
      },
      {
        heading: '3. Production Regularization & Numerical Stability',
        body: 'In Ridge Regression (L_2), adding λI shifts every singular value σ_i^2 → σ_i^2 + λ, bounding matrix inversion even with collinear features. In deep networks, decoupled weight decay (AdamW) avoids distorting adaptive gradient scaling.',
      },
    ],
    mathematicalDerivations: [
      {
        title: 'Closed-Form Ridge Regression & Conditioning Improvement',
        steps: [
          'Objective: J(w) = ||Xw - y||_2^2 + λ ||w||_2^2',
          'Expand: J(w) = (Xw - y)^T(Xw - y) + λ w^T w',
          'Gradient w.r.t. w: ∇_w J(w) = 2 X^T(Xw - y) + 2λw = 0',
          'Rearrange: (X^T X + λ I) w* = X^T y',
          'Using SVD X = U Σ V^T: w* = V diag( σ_i / (σ_i^2 + λ) ) U^T y',
          'Notice: Even when σ_i → 0 (rank-deficient / collinear features), denominator σ_i^2 + λ >= λ > 0!',
        ],
      },
    ],
    diagramSpec: {
      diagramType: 'cs_optimization_l1_l2',
      title: 'L1 (Lasso) vs L2 (Ridge) Constraint Contours & Gradient Zig-Zag',
      caption: 'Hand-drawn intuition: Elliptical loss contours intersect the L1 diamond cleanly on axis w_1 = 0, inducing sparsity.',
      annotations: ['L1 Diamond: |w1|+|w2| <= t', 'L2 Circle: w1²+w2² <= t²', 'Sparse Solution on Axis', 'Ill-conditioned κ >> 1'],
    },
    solvedNumerical: {
      title: 'Maximum Safe Learning Rate & Ridge Shrinkage Calculation',
      given: 'Quadratic loss L(w) = 1/2 w^T H w where H = diag(20, 0.5). Initial point w_0 = [1, 4]^T. Compare step size η = 0.08 vs η = 0.12.',
      toFind: '1) Condition number κ(H); 2) Maximum stable learning rate η_max; 3) Eigen-direction behavior at η = 0.12.',
      formulaUsed: 'κ = λ_max / λ_min; Stability requires |1 - η λ_i| < 1  =>  η < 2 / λ_max.',
      stepByStepSolution: [
        'Eigenvalues of diagonal H are λ_max = 20, λ_min = 0.5.',
        'Condition number κ(H) = 20 / 0.5 = 40.',
        'Stability upper bound: η_max = 2 / λ_max = 2 / 20 = 0.10.',
        'At η = 0.08 (< 0.10): |1 - 0.08(20)| = |-0.6| < 1 (oscillates but converges) and |1 - 0.08(0.5)| = 0.96 (slow crawl).',
        'At η = 0.12 (> 0.10): |1 - 0.12(20)| = |-1.4| > 1 → Diverges exponentially along w_1!',
      ],
      finalAnswer: 'κ = 40; η_max = 0.10; η = 0.12 diverges along the steep eigenvector while η = 0.08 converges.',
      engineeringSanityCheck: 'Always normalize features (StandardScaler on train split only) to slash κ from 10^4 down near 10 before tuning LR.',
    },
    industryExample: 'At large-scale ad-CTR teams, unscaled features (age 18–70 vs income 10^4–10^7) make κ > 10^6; feature standardization + AdamW warmup stabilizes training 10x faster.',
    commonMistakes: [
      'Calling fit_transform() on the entire dataset before train/val split—leaks test mean/variance.',
      'Conflating L2 regularization in SGD with Adam + L2 penalty instead of decoupled AdamW.',
      'Increasing batch size without scaling learning rate or warmup steps.',
    ],
    advancedInsights: 'Sharpness-Aware Minimization (SAM) seeks flat minima where loss stays low under weight perturbations ε, directly improving out-of-distribution generalization.',
    formulaSheet: [
      { label: 'Ridge Normal Eq.', expr: 'w* = (X^T X + λI)^{-1} X^T y' },
      { label: 'Lipschitz Step Bound', expr: '0 < η < 2 / L_smooth' },
      { label: 'AdamW Update', expr: 'w_{t+1} = w_t(1 - ηλ) - η m̂_t / (√v̂_t + ε)' },
    ],
    interviewExplainer: 'In 60 seconds: "Gradient descent minimizes a local quadratic upper bound; when features have vastly different scales, the Hessian condition number blows up and causes zig-zagging. Normalization, momentum, and decoupled AdamW tame ill-conditioning, while L1 geometry induces exact sparsity at constraint corners."',
    quiz: [
      {
        id: 'q-grad-1',
        prompt: 'For f(w) = 25 w_1^2 + 0.5 w_2^2 (so H = diag(50, 1)), what is the maximum learning rate η for vanilla gradient descent stability?',
        options: ['0.02', '0.04', '1.00', '2.00'],
        correctIndex: 1,
        explanation: 'λ_max = 50, so η_max = 2 / λ_max = 2 / 50 = 0.04.',
      },
      {
        id: 'q-grad-2',
        prompt: 'Why does L1 regularization produce sparse weights more readily than L2?',
        options: [
          'L1 has smaller derivatives near zero',
          'L1 constraint diamond corners lie on coordinate axes where weights are zero',
          'L1 ignores correlated features automatically via SVD',
          'L2 is non-convex',
        ],
        correctIndex: 1,
        explanation: 'Elliptical level sets of MSE hit the sharp corners of the L1 ball on the coordinate axes with high probability.',
      },
    ],
  },

  'top-aiml-attention': {
    notebookStyle: 'engineering_grid',
    notebookTab: 'CS & AI · Transformers & LLM Systems',
    estimatedReadMinutes: 20,
    highlightedDefinitions: [
      { term: 'Scaled Dot-Product Attention', definition: 'Attention(Q,K,V) = softmax(QK^T / √d_k + M) V. Dividing by √d_k keeps pre-softmax variance at 1.', color: 'yellow' },
      { term: 'KV-Cache (Autoregressive Decoding)', definition: 'Stores past Key and Value tensors across decoding steps so new tokens compute attention in O(N) instead of recomputing O(N²) over full history.', color: 'olive' },
      { term: 'Grouped-Query Attention (GQA)', definition: 'Shares Key/Value heads across groups of Query heads (e.g., 32 Q-heads, 8 KV-heads) to shrink KV-cache VRAM by 4x.', color: 'coral' },
    ],
    fundamentalsToAdvanced: [
      {
        heading: '1. From RNN Bottlenecks to Parallel Self-Attention',
        body: 'Recurrent networks process tokens sequentially O(N) steps, forcing distant dependencies through a compressed hidden vector. Self-attention creates direct O(1) path length between any two tokens via content-based dot products QK^T.',
      },
      {
        heading: '2. Why Causal Masking & Positional Embeddings (RoPE) Matter',
        body: 'Without positional encoding, attention is permutation-equivariant (bag of tokens). Rotary Position Embeddings (RoPE) rotate Q and K sub-vectors by mθ, making the dot product depend strictly on relative offset (m - n). Causal mask M sets future upper-triangular entries to -∞ prior to softmax.',
      },
      {
        heading: '3. Prefill vs Decode Phase: Compute-Bound vs Memory-Bandwidth-Bound',
        body: 'Prefill processes the whole prompt in parallel (high arithmetic intensity, GPU compute-bound). Autoregressive token decode generates 1 token at a time, loading gigabytes of weights and KV-cache per token (memory-bandwidth-bound!).',
      },
    ],
    mathematicalDerivations: [
      {
        title: 'Variance Proof for 1 / √d_k Scaling',
        steps: [
          'Assume entries q_i, k_i ~ i.i.d. with mean 0 and variance 1.',
          'Dot product s = Σ_{i=1}^{d_k} q_i k_i.',
          'E[s] = Σ E[q_i]E[k_i] = 0.',
          'Var(s) = Σ Var(q_i k_i) = Σ E[q_i^2]E[k_i^2] = d_k (since independent, zero mean).',
          'StdDev(s) = √d_k. Dividing by √d_k sets Var(s / √d_k) = 1, preventing softmax Jacobian collapse!',
        ],
      },
    ],
    diagramSpec: {
      diagramType: 'cs_transformer_attention',
      title: 'Multi-Head Causal Attention & KV-Cache Memory Flow',
      caption: 'Q, K, V projections → Scaled Dot-Product (1/√d_k) → Causal Mask (-∞) → Softmax → Weighted Sum with KV-Cache append.',
      annotations: ['Q [B, H, 1, d_k]', 'K,V Cache [B, H_kv, S, d_k]', 'Mask upper triangle (-∞)', 'Softmax along last dim'],
    },
    solvedNumerical: {
      title: 'KV-Cache VRAM Footprint for a 7B / 8B Model Serving Request',
      given: 'Llama-style 8B architecture: L = 32 layers, n_kv_heads = 8 (GQA), head_dim d_k = 128, sequence length S = 8192 tokens, batch size B = 16, precision = FP16 (2 bytes).',
      toFind: 'Total KV-cache memory in GB (GiB equivalent) across all 16 concurrent sequences.',
      formulaUsed: 'KV_bytes = 2 (K and V) × L × n_kv_heads × d_k × S × B × bytes_per_elem',
      stepByStepSolution: [
        'Per token per layer: 2 × 8 × 128 × 2 bytes = 4,096 bytes = 4 KB.',
        'Per token across 32 layers: 32 × 4 KB = 128 KB / token.',
        'Per 8192-token sequence: 8192 × 128 KB = 1,048,576 KB = 1,024 MB = 1.0 GiB!',
        'For batch size B = 16 concurrent users: 16 × 1.0 GiB = 16.0 GiB just for KV-cache (plus ~16 GB weights in FP16 = 32 GiB total).',
      ],
      finalAnswer: '16.0 GiB KV-cache (1.0 GiB per 8K sequence). Without GQA (if 32 KV heads), it would be 64 GiB!',
      engineeringSanityCheck: 'This explains why vLLM PagedAttention + GQA + FP8 KV-cache are essential in production LLM serving.',
    },
    industryExample: 'Production serving engines (vLLM / TensorRT-LLM) allocate KV-cache in non-contiguous 16-token blocks (like OS virtual memory paging) to eliminate internal fragmentation and serve 3–4x larger batches.',
    commonMistakes: [
      'Forgetting the factor of 2 (both Key AND Value tensors) in KV-cache sizing.',
      'Sizing GPU memory using only model parameter count (e.g. 14 GB for 7B FP16) and crashing with OOM on long context.',
      'Using attention weights directly as "feature importance explanations" without verifying gradient attribution.',
    ],
    advancedInsights: 'FlashAttention fuses QK^T, softmax, and V multiplication inside GPU SRAM tiles using online softmax rescaling, avoiding writing the O(N²) attention matrix to HBM.',
    formulaSheet: [
      { label: 'Attention', expr: 'softmax((QK^T)/√d_k + M) V' },
      { label: 'KV-Cache Bytes', expr: '2 · L · H_kv · d_k · S · B · b' },
      { label: 'Decode Arithmetic Intensity', expr: '≈ 1 FLOP / byte (memory bound)' },
    ],
    interviewExplainer: 'In 60 seconds: "Scaled dot-product attention divides by √d_k to keep unit variance so softmax gradients do not vanish. In production inference, prefill is compute-bound while token-by-token decoding is memory-bandwidth-bound by loading weights and the growing KV-cache—which is why GQA, PagedAttention, and quantization matter."',
    quiz: [
      {
        id: 'q-attn-1',
        prompt: 'Why is autoregressive LLM token generation primarily memory-bandwidth-bound rather than compute-bound?',
        options: [
          'Softmax cannot run on tensor cores',
          'Each generated token must read all model weights and KV-cache from HBM for just ~1 token of matrix-vector FLOPs',
          'RoPE requires CPU synchronization',
          'Dropout slows down decoding',
        ],
        correctIndex: 1,
        explanation: 'Batch=1 or small-batch decode performs matrix-vector ops with very low arithmetic intensity (FLOPs/byte), saturating HBM bandwidth.',
      },
      {
        id: 'q-attn-2',
        prompt: 'If you switch from Multi-Head Attention (32 KV heads) to GQA (8 KV heads), how much does KV-cache memory shrink?',
        options: ['2x', '4x', '8x', 'No change'],
        correctIndex: 1,
        explanation: 'KV-cache scales linearly with n_kv_heads: 32 / 8 = 4x reduction.',
      },
    ],
  },

  // ==================== CIVIL ENGINEERING ====================
  'top-civ-bmd': {
    notebookStyle: 'ruled_lab',
    notebookTab: 'Civil · Structural Analysis & IS 456 RC Design',
    estimatedReadMinutes: 20,
    highlightedDefinitions: [
      { term: 'Fundamental Differential Relations', definition: 'dV/dx = -w(x) (slope of SFD = -load intensity) and dM/dx = V(x) (slope of BMD = shear force). Maximum moment occurs where V(x) = 0 or changes sign!', color: 'yellow' },
      { term: 'Balanced vs Under-Reinforced Section (IS 456)', definition: 'Limit state restricts x_u <= x_u,max (0.46d for Fe500) so tension steel yields (ε_st >= 0.002 + 0.87fy/Es) before concrete crushes at ε_cu = 0.0035 — giving ductile warning deflection.', color: 'olive' },
      { term: 'Point of Contraflexure', definition: 'Location where Bending Moment M(x) = 0 and changes sign (sagging ↔ hogging) — determines top vs bottom rebar curtailment.', color: 'coral' },
    ],
    fundamentalsToAdvanced: [
      {
        heading: '1. Load Path & Internal Force Intuition (SFD & BMD)',
        body: 'Before opening ETABS or STAAD, trace gravity load: Slab → Secondary Beam → Primary Girder → Column → Footing → Soil. Positive (sagging) moment puts bottom fibers in tension (main steel at bottom); negative (hogging) moment over continuous supports puts top fibers in tension (main steel at top!).',
      },
      {
        heading: '2. IS 456 Stress Block & Limiting Moment Mu,lim',
        body: 'IS 456 adopts a parabolic-rectangular concrete stress block with partial safety factor γ_m = 1.5 and 0.67 size factor → peak stress = 0.446 fck, total compression C_u = 0.36 fck b x_u acting at 0.42 x_u from extreme compression fiber. Steel tension T_u = 0.87 fy A_st.',
      },
      {
        heading: '3. Shear & Development Length (Ld) Detailing',
        body: 'If nominal shear stress τ_v > τ_c (from IS 456 Table 19 based on 100 Ast/bd), provide vertical stirrups for V_us = V_u - τ_c b d. Never exceed τ_c,max! Every bar must extend at least L_d = (φ σ_s) / (4 τ_bd) past maximum stress points.',
      },
    ],
    mathematicalDerivations: [
      {
        title: 'Derivation of Limiting Moment Capacity Mu,lim (IS 456:2000)',
        steps: [
          'Linear strain compatibility at balanced failure: x_u,max / d = 0.0035 / (0.0035 + 0.002 + 0.87 fy / Es).',
          'For Fe500 (fy = 500 MPa, Es = 2×10^5 MPa): x_u,max / d = 0.0035 / 0.007675 = 0.456 ≈ 0.46.',
          'Compression force: C_u = 0.36 f_ck · b · x_u,max.',
          'Lever arm: z = d - 0.42 x_u,max.',
          'Mu,lim = C_u · z = 0.36 (x_u,max/d) [1 - 0.42 (x_u,max/d)] f_ck b d².',
          'Plug x_u,max/d = 0.46 (Fe500): Mu,lim = 0.133 f_ck b d² (0.138 for Fe415, 0.148 for Fe250).',
        ],
      },
    ],
    diagramSpec: {
      diagramType: 'civil_bmd_sfd',
      title: 'Simply Supported / Continuous Beam SFD, BMD & IS 456 Strain-Stress Block',
      caption: 'Left: Beam load → Shear Force (V=0 at M_max) → Bending Moment Diagram. Right: Linear strain (0.0035) and parabolic-rectangular stress block (Cu = 0.36 fck b xu).',
      annotations: ['w (kN/m)', 'V_max = wL/2', 'M_max = wL²/8', 'ε_cu = 0.0035', 'Cu = 0.36 fck b xu', 'z = d - 0.42 xu'],
    },
    solvedNumerical: {
      title: 'Singly / Doubly Reinforced RC Beam Check & Steel Area (IS 456)',
      given: 'Beam width b = 300 mm, effective depth d = 500 mm, M25 concrete (fck = 25 MPa), Fe500 steel (fy = 500 MPa). Factored design moment Mu = 220 kN·m.',
      toFind: '1) Check if singly reinforced section suffices (Mu vs Mu,lim); 2) Required tension steel area Ast.',
      formulaUsed: 'Mu,lim = 0.133 fck b d²;  Mu = 0.87 fy Ast d [1 - (Ast fy)/(b d fck)]',
      stepByStepSolution: [
        'Calculate Mu,lim = 0.133 × 25 × 300 × 500² = 249.375 × 10^6 N·mm = 249.38 kN·m.',
        'Since Mu (220 kN·m) < Mu,lim (249.38 kN·m), a singly reinforced under-reinforced section works!',
        'Solve quadratic for Ast: 220×10^6 = 0.87 × 500 × Ast × 500 [1 - (500 Ast)/(300 × 500 × 25)].',
        'Simplify: 220×10^6 = 217,500 Ast - 29.0 Ast²  =>  29 Ast² - 217,500 Ast + 220×10^6 = 0.',
        'Ast = [217,500 - √(217,500² - 4×29×220×10^6)] / 58 = 1,210 mm² (provide 4 nos. 20mm φ bars = 1,256 mm²).',
        'Check minimum steel Ast,min = 0.85 b d / fy = 255 mm² < 1,256 mm² < 0.04 b D (6,600 mm²). OK!',
      ],
      finalAnswer: 'Singly reinforced OK (Mu < Mu,lim = 249.4 kN·m); Ast,req = 1,210 mm² → Provide 4-#20mm bars (1,256 mm²).',
      engineeringSanityCheck: 'Quick lever arm check: z ≈ 0.86d = 430 mm → Ast ≈ 220×10^6 / (435 × 430) = 1,176 mm² (within 3%!).',
    },
    industryExample: 'During G+10 residential beam checks in ETABS, beams at lower storeys often hit Mu > Mu,lim due to seismic hogging moments; structural engineers either deepen the beam by 75mm or add compression steel (Asc) with closed stirrup ties.',
    commonMistakes: [
      'Placing bottom-curtailed bars across continuous column supports where hogging tension is at the TOP.',
      'Forgetting 1.5x load factor when converting service dead+live moments into ultimate Mu.',
      'Ignoring minimum clear bar spacing (aggregate size + 5mm or bar diameter) causing concrete honeycombing on site.',
    ],
    advancedInsights: 'In continuous frames, moment redistribution (up to 30% in IS 456 / 15% in seismic frames) relieves congested support hogging reinforcement by shifting moment into midspan sagging.',
    formulaSheet: [
      { label: 'Mu,lim (Fe500)', expr: '0.133 f_ck b d²' },
      { label: 'Shear Stirrup Spacing', expr: 'S_v = (0.87 f_y A_sv d) / V_us' },
      { label: 'Development Length', expr: 'L_d = (φ · 0.87 f_y) / (4 τ_bd)' },
    ],
    interviewExplainer: 'In 60 seconds: "Shear force is the derivative of bending moment, so peak moment occurs where shear crosses zero. In IS 456 RC design, we keep neutral axis depth xu below xu,max (0.46d for Fe500) so steel yields smoothly before concrete crushes at 0.0035 strain, giving ductile warning instead of brittle collapse."',
    quiz: [
      {
        id: 'q-civ-1',
        prompt: 'For an M25, Fe500 beam (b = 250 mm, d = 400 mm), what is Mu,lim?',
        options: ['99.5 kN·m', '133.0 kN·m', '148.0 kN·m', '210.0 kN·m'],
        correctIndex: 1,
        explanation: 'Mu,lim = 0.133 × 25 × 250 × 400² = 133.0 × 10^6 N·mm = 133.0 kN·m.',
      },
      {
        id: 'q-civ-2',
        prompt: 'Why must over-reinforced RC beams be avoided in structural design?',
        options: [
          'They require smaller stirrups',
          'Concrete crushes suddenly before tension steel yields, causing brittle failure',
          'Steel corrodes faster',
          'They increase bond length unnecessarily',
        ],
        correctIndex: 1,
        explanation: 'Over-reinforced sections fail by compression concrete crushing at 0.0035 strain without prior ductile steel yielding.',
      },
    ],
  },

  'top-civ-seismic': {
    notebookStyle: 'ruled_lab',
    notebookTab: 'Civil · IS 1893 Seismic & IS 13920 Ductility',
    estimatedReadMinutes: 18,
    highlightedDefinitions: [
      { term: 'Design Horizontal Acceleration A_h', definition: 'A_h = (Z/2) · (S_a/g) / (R/I). Notice R (Response Reduction Factor: 3 for OMRF, 5 for SMRF) lowers elastic force ONLY if ductile detailing is provided!', color: 'yellow' },
      { term: 'Strong-Column Weak-Beam (SCWB)', definition: 'Sum of column moment capacities at a joint >= 1.4 × sum of beam moment capacities (IS 13920 Cl. 7.2) so plastic hinges form in beams, not columns.', color: 'olive' },
    ],
    fundamentalsToAdvanced: [
      {
        heading: '1. Elastic Spectrum vs Design Force (Why R = 5 Requires Ductility)',
        body: 'Designing a building to remain purely elastic during a major Zone IV/V earthquake is uneconomical. IS 1893 divides the elastic force by R (5 for SMRF), intentionally allowing controlled yielding in beam ends. Without IS 13920 confining hoops, columns fail in shear/buckling before energy dissipation occurs!',
      },
      {
        heading: '2. Cracked Section Stiffness & Storey Drift Check',
        body: 'Uncracked gross inertia Ig overestimates building stiffness and underpredicts drift. IS 1893 Cl. 6.4.3.1 mandates 0.70 Ig for columns and 0.35 Ig for beams. Inter-storey drift under unfactored seismic load must not exceed 0.004 × storey height.',
      },
    ],
    mathematicalDerivations: [
      {
        title: 'Seismic Base Shear V_B Calculation (IS 1893:2016)',
        steps: [
          'Fundamental period (RC frame without infill): T_a = 0.075 h^{0.75} (or 0.09 h / √d with infill).',
          'Read spectral acceleration S_a/g from soil-type curve (e.g., Medium Soil II: 2.5 for 0.10 <= T <= 0.55, 1.36/T for 0.55 <= T <= 4.0).',
          'Compute A_h = (Z / 2) × (I / R) × (S_a / g). Minimum A_h >= Z/2? No: V_B >= minimum design base shear per Table 8.',
          'Seismic weight W = Σ DL + 0.25 LL (if LL <= 3 kN/m²) or 0.50 LL (if LL > 3 kN/m²).',
          'Design Base Shear V_B = A_h · W, distributed vertically proportional to W_i h_i².',
        ],
      },
    ],
    diagramSpec: {
      diagramType: 'civil_seismic_frame',
      title: 'Seismic Lateral Force Distribution & Strong-Column Weak-Beam Hinge Mechanism',
      caption: 'Parabolic lateral force profile Qi ∝ Wi hi² vs plastic hinge formation in beams (ductile) rather than soft-storey column hinges.',
      annotations: ['Q_i = V_B (W_i h_i²) / Σ W_j h_j²', 'Δ_storey <= 0.004 h', 'Σ M_col >= 1.4 Σ M_beam', 'Confining hoops s <= d/4'],
    },
    solvedNumerical: {
      title: 'Manual Seismic Base Shear V_B Verification for a 6-Storey RC Building',
      given: 'Zone IV (Z = 0.24), Residential (I = 1.0), SMRF (R = 5.0), Medium Soil (Type II), Total height h = 19.2 m (bare frame), Total seismic weight W = 28,000 kN.',
      toFind: 'Fundamental period T_a, Design coefficient A_h, and Base Shear V_B.',
      formulaUsed: 'T_a = 0.075 h^{0.75};  A_h = (Z/2)(I/R)(S_a/g);  V_B = A_h W',
      stepByStepSolution: [
        'T_a = 0.075 × (19.2)^{0.75} = 0.075 × 9.16 = 0.687 s.',
        'For Medium Soil (Type II) and T_a = 0.687 s (between 0.55 and 4.0 s): S_a/g = 1.36 / 0.687 = 1.980.',
        'A_h = (0.24 / 2) × (1.0 / 5.0) × 1.980 = 0.12 × 0.2 × 1.980 = 0.0475 (4.75% of g).',
        'V_B = 0.0475 × 28,000 kN = 1,330 kN.',
      ],
      finalAnswer: 'T_a = 0.687 s; A_h = 4.75%; Design Base Shear V_B = 1,330 kN.',
      engineeringSanityCheck: 'When running Response Spectrum in ETABS, verify dynamic V_dyn is scaled up to match 1,330 kN if V_dyn < V_B!',
    },
    industryExample: 'Before issuing drawings for a Zone IV tower, lead structural engineers run this exact 4-line hand check to confirm ETABS did not accidentally apply R=5 without SMRF detailing or miss 25% live load in mass source.',
    commonMistakes: [
      'Including 100% live load or forgetting roof live load = 0 in seismic mass source.',
      'Not scaling Response Spectrum base shear up to static V_B.',
      'Ignoring torsional irregularity when mass center and stiffness center are offset.',
    ],
    advancedInsights: 'In high-seismic zones, adding symmetric RC shear walls near building perimeter boosts torsional stiffness dramatically while keeping floor drift well below 0.002h.',
    formulaSheet: [
      { label: 'Design Spectral Coeff.', expr: 'A_h = (Z/2)(I/R)(S_a/g)' },
      { label: 'Base Shear', expr: 'V_B = A_h · W' },
      { label: 'Storey Drift Limit', expr: 'Δ_max <= 0.004 h_storey' },
    ],
    interviewExplainer: 'In 60 seconds: "IS 1893 reduces elastic seismic forces by R=5 for SMRF only because IS 13920 ductile detailing forces plastic hinges to form in beams rather than columns, dissipating energy safely without brittle column shear collapse."',
    quiz: [
      {
        id: 'q-seis-1',
        prompt: 'What percentage of a 2.5 kN/m² floor live load is included in seismic weight W per IS 1893:2016?',
        options: ['0%', '25%', '50%', '100%'],
        correctIndex: 1,
        explanation: 'For imposed load <= 3.0 kN/m², IS 1893 specifies 25% live load participation in seismic weight.',
      },
    ],
  },

  // ==================== MECHANICAL ENGINEERING ====================
  'top-mech-fatigue': {
    notebookStyle: 'engineering_grid',
    notebookTab: 'Mechanical · Machine Design & Fatigue',
    estimatedReadMinutes: 18,
    highlightedDefinitions: [
      { term: 'Von Mises Distortion Energy Criterion', definition: 'σ_v = √(σ_1² - σ_1σ_2 + σ_2²) or √(σ_x² + 3τ_xy²) for uniaxial + torsion. Most accurate yield theory for ductile metals.', color: 'yellow' },
      { term: 'Endurance Limit S_e & Marin Factors', definition: 'S_e = k_a k_b k_c k_d k_e S_e′. Surface finish (k_a), size (k_b), and reliability (k_e) drastically knock down lab polished S_e′ ≈ 0.5 S_ut!', color: 'olive' },
      { term: 'Modified Goodman Fatigue Line', definition: 'σ_a / S_e + σ_m / S_ut = 1 / n. Separates alternating stress amplitude σ_a from mean stress σ_m.', color: 'coral' },
    ],
    fundamentalsToAdvanced: [
      {
        heading: '1. Why Static Factor of Safety Fails Under Rotating Loads',
        body: 'A rotating power-transmission shaft under constant transverse gear load experiences completely reversed bending stress (+σ → -σ every revolution) combined with steady mean torque (τ_m). Micro-cracks nucleate at stress-concentration fillets (K_f) well below yield stress S_y.',
      },
      {
        heading: '2. Stress Concentration & Notch Sensitivity (K_t → K_f)',
        body: 'Geometric steps, keyways, and snap-ring grooves multiply nominal stress by theoretical K_t. Ductile steels reduce peak sensitivity via local micro-yielding: K_f = 1 + q(K_t - 1), where notch sensitivity q ∈ [0,1] increases with material hardness and fillet radius.',
      },
    ],
    mathematicalDerivations: [
      {
        title: 'DE-Goodman Shaft Diameter Formula (ASME / Shigley)',
        steps: [
          'Bending gives alternating normal stress: σ_a = K_f (32 M_a) / (π d³).',
          'Steady torque gives mean shear stress: τ_m = K_fs (16 T_m) / (π d³).',
          'Von Mises equivalent alternating & mean stresses: σ_a′ = σ_a,  σ_m′ = √(3 τ_m²).',
          'Substitute into Modified Goodman: σ_a′ / S_e + σ_m′ / S_ut = 1 / n.',
          'Solve for shaft diameter d: d = [ (16n/π) { (2 K_f M_a)/S_e + √(3)(K_fs T_m)/S_ut } ]^{1/3}.',
        ],
      },
    ],
    diagramSpec: {
      diagramType: 'mech_stress_goodman',
      title: 'Mohr’s Circle (Combined σ + τ) & Modified Goodman Fatigue Envelope',
      caption: 'Left: Principal stresses & τ_max on shaft surface. Right: Safe operating region bounded by Yield (Langer) and Fatigue (Goodman) lines.',
      annotations: ['σ_1, σ_2 = σ/2 ± √((σ/2)² + τ²)', 'S_e (Endurance)', 'S_ut (Ultimate)', 'Safety Factor n = 1 / (σ_a/S_e + σ_m/S_ut)'],
    },
    solvedNumerical: {
      title: 'Rotating Shaft Von Mises & Goodman Fatigue Factor of Safety',
      given: '30 mm diameter machined steel shaft (S_ut = 600 MPa, S_y = 450 MPa, corrected endurance limit S_e = 210 MPa). Carries alternating bending moment M_a = 180 N·m (K_f = 1.6) and steady torque T_m = 250 N·m (K_fs = 1.3).',
      toFind: 'Von Mises alternating stress σ_a′, mean stress σ_m′, and Modified Goodman safety factor n.',
      formulaUsed: 'σ_a′ = K_f (32 M_a)/(π d³);  σ_m′ = √3 · K_fs (16 T_m)/(π d³);  1/n = σ_a′/S_e + σ_m′/S_ut',
      stepByStepSolution: [
        'π d³ = π × (0.030)³ = 8.482 × 10^{-5} m³.',
        'σ_a′ = 1.6 × (32 × 180) / (8.482 × 10^{-5}) = 108.65 MPa.',
        'τ_m = 1.3 × (16 × 250) / (8.482 × 10^{-5}) = 61.31 MPa → σ_m′ = √3 × 61.31 = 106.19 MPa.',
        '1/n = (108.65 / 210) + (106.19 / 600) = 0.5174 + 0.1770 = 0.6944.',
        'n = 1 / 0.6944 = 1.44 (infinite life safe; also check Langer yield: (108.65+106.19)/450 = 0.477 → n_y = 2.09).',
      ],
      finalAnswer: 'σ_a′ = 108.7 MPa, σ_m′ = 106.2 MPa, Fatigue Safety Factor n = 1.44.',
      engineeringSanityCheck: 'Notice that ignoring K_f = 1.6 would falsely predict n = 2.01—stress concentration at fillets dominates fatigue failures!',
    },
    industryExample: 'Automotive driveshafts and industrial gearbox input shafts always use generous undercut relief grooves or rolled fillets at bearing shoulders to drop K_t from ~2.8 down to ~1.4, doubling fatigue life without adding weight.',
    commonMistakes: [
      'Using raw polished lab S_e′ = 0.5 S_ut without Marin surface/size knockdown factors.',
      'Applying stress concentration K_f to static yield check in ductile steel (localized yielding redistributes stress).',
      'Forgetting √3 factor when converting torsional shear τ_m into Von Mises mean stress σ_m′.',
    ],
    advancedInsights: 'Aluminum alloys (like 6061-T6) lack a true endurance knee—always define fatigue strength at N = 5 × 10^8 cycles instead of assuming infinite life.',
    formulaSheet: [
      { label: 'Von Mises (2D + Shear)', expr: 'σ_v = √(σ_x² + 3 τ_xy²)' },
      { label: 'Goodman Criterion', expr: 'σ_a′ / S_e + σ_m′ / S_ut = 1 / n' },
      { label: 'Notch Factor', expr: 'K_f = 1 + q (K_t - 1)' },
    ],
    interviewExplainer: 'In 60 seconds: "Rotating shafts face cyclic bending plus steady torsion. We combine them using Von Mises distortion energy, apply notch sensitivity K_f at fillets, knock down endurance limit with Marin surface/size factors, and verify both infinite fatigue life (Goodman) and first-cycle yield (Langer)."',
    quiz: [
      {
        id: 'q-mech-1',
        prompt: 'Under uniaxial bending stress σ and torsional shear τ, what is the Von Mises equivalent stress?',
        options: ['√(σ² + τ²)', '√(σ² + 3τ²)', 'σ + τ', '√(σ² + 2τ²)'],
        correctIndex: 1,
        explanation: 'Distortion energy theory yields σ_v = √(σ² + 3τ²).',
      },
    ],
  },

  'top-mech-gdt': {
    notebookStyle: 'engineering_grid',
    notebookTab: 'Mechanical · ASME Y14.5 GD&T & Tolerance Stack-Up',
    estimatedReadMinutes: 16,
    highlightedDefinitions: [
      { term: '3-2-1 Datum Reference Frame', definition: 'Primary Datum A constrains 3 DOF (plane, >=3 contact points), Secondary Datum B constrains 2 DOF (perpendicular edge/axis), Tertiary Datum C constrains 1 DOF (stop).', color: 'yellow' },
      { term: 'True Position + MMC (Ⓜ) Bonus Tolerance', definition: 'Total positional tolerance = Stated Tolerance + (Actual Hole Size - MMC Hole Size). Lets larger holes pass inspection if position shifts slightly.', color: 'olive' },
    ],
    fundamentalsToAdvanced: [
      {
        heading: '1. Why Coordinate (±) Tolerancing Fails on Bolt Patterns',
        body: 'Square ±0.1 mm X/Y tolerances create a 0.2 × 0.2 mm square zone whose diagonal is 0.283 mm—rejecting perfectly good parts along diagonal corners while letting extreme diagonals violate mating bolts! True Position uses a circular/cylindrical zone (⌀0.28 mm), increasing acceptable area by 57%.',
      },
      {
        heading: '2. Worst-Case vs Statistical RSS Tolerance Stack-Up',
        body: 'Worst-Case sums |±t_i| linearly (zero defects, tighter/costlier tolerances). Root-Sum-Squares (RSS = √Σ t_i²) assumes independent centered normal distributions (3σ) and keeps high-volume manufacturing affordable.',
      },
    ],
    mathematicalDerivations: [
      {
        title: 'Floating Fastener True Position Formula',
        steps: [
          'For two mating plates with clearance holes H_min (MMC) and bolts of max diameter F_max:',
          'Minimum radial clearance per hole = (H_min - F_max) / 2.',
          'Therefore, total diametral True Position tolerance at MMC: T = H_min - F_max.',
          'If actual machined hole is H_act > H_min, Bonus Tolerance = H_act - H_min.',
        ],
      },
    ],
    diagramSpec: {
      diagramType: 'mech_gdt_frame',
      title: 'Feature Control Frame (True Position Ⓜ) & Circular vs Square Tolerance Zone',
      caption: 'Datum A|B|C 3-2-1 constraints and circular True Position zone yielding 57% more usable tolerance area.',
      annotations: ['| ⌖ | ⌀0.20 Ⓜ | A | B | C |', 'Circular Zone (+57% area)', 'Bonus = Actual - MMC'],
    },
    solvedNumerical: {
      title: 'True Position Bonus Tolerance & RSS Stack-Up Gap Check',
      given: 'M8 bolt (max shank F_max = 8.00 mm) passes through clearance hole ⌀8.40 +0.20 / -0.00 mm with callout | ⌖ | ⌀0.40 Ⓜ | A | B | C |. Measured hole = 8.55 mm.',
      toFind: '1) Virtual condition of hole; 2) Total allowed True Position tolerance for this inspected part.',
      formulaUsed: 'VC_internal = MMC - GeoTol;  Total Tol = Stated Tol + (Actual - MMC)',
      stepByStepSolution: [
        'MMC of internal hole = smallest hole = 8.40 mm.',
        'Virtual Condition (worst-case mating boundary) = 8.40 - 0.40 = 8.00 mm == F_max (guaranteed bolt assembly!).',
        'Bonus tolerance earned = Actual (8.55) - MMC (8.40) = 0.15 mm.',
        'Total allowed positional tolerance = 0.40 + 0.15 = 0.55 mm diameter.',
      ],
      finalAnswer: 'Virtual Condition = 8.00 mm (clears M8 bolt); Total allowed True Position = ⌀0.55 mm.',
      engineeringSanityCheck: 'Verify VC >= F_max; if VC < F_max, bolts can interfere even when parts pass CMM!',
    },
    industryExample: 'In EV motor housings, Datum A is the mounting flange face, Datum B is the stator pilot bore, and Datum C is a dowel pin hole—guaranteeing rotor-stator concentricity in assembly.',
    commonMistakes: [
      'Using LMC instead of MMC for clearance bolt holes where assembly clearance matters.',
      'Assigning Datum A to a tiny side edge instead of the largest stable mating surface.',
    ],
    advancedInsights: 'Always align Datum A/B/C with how the part mates in the real machine AND how CMM/fixtures clamp it.',
    formulaSheet: [
      { label: 'Floating Fastener', expr: 'T = H_MMC - F_MMC' },
      { label: 'RSS Stack-Up', expr: 'T_rss = √(Σ t_i²)' },
    ],
    interviewExplainer: 'In 60 seconds: "GD&T replaces ambiguous square tolerances with cylindrical zones anchored to physical 3-2-1 mating datums. Applying MMC grants bonus tolerance as holes grow toward LMC while preserving the Virtual Condition boundary so mating fasteners always fit."',
    quiz: [
      {
        id: 'q-gdt-1',
        prompt: 'What is the Maximum Material Condition (MMC) of a hole dimensioned 10.2 ± 0.1 mm?',
        options: ['10.3 mm', '10.2 mm', '10.1 mm', '10.0 mm'],
        correctIndex: 2,
        explanation: 'A hole has maximum material left in the plate when the hole is at its SMALLEST size: 10.2 - 0.1 = 10.1 mm.',
      },
    ],
  },

  // ==================== ELECTRICAL ENGINEERING ====================
  'top-eee-perunit': {
    notebookStyle: 'ruled_lab',
    notebookTab: 'Electrical · Power Systems & Fault Analysis',
    estimatedReadMinutes: 18,
    highlightedDefinitions: [
      { term: 'Per-Unit Base Change Formula', definition: 'Z_pu,new = Z_pu,old × (S_base,new / S_base,old) × (V_base,old / V_base,new)². Eliminates √3 and transformer turns ratios across voltage levels!', color: 'yellow' },
      { term: 'Symmetrical Fault Current I_f″', definition: 'I_f″ = V_prefault,pu / Z_th,pu × I_base. Subtransient reactance X_d″ governs peak initial fault current (first cycle breaker interrupting duty).', color: 'olive' },
    ],
    fundamentalsToAdvanced: [
      {
        heading: '1. Why Every Power Engineer Works in Per-Unit',
        body: 'In a multi-voltage grid (132 kV → 33 kV → 11 kV → 415 V), tracking transformer turns ratios and √3 factors manually invites arithmetic errors. Choosing S_base globally and scaling V_base by nominal transformer ratios collapses transformers into pure series impedances jX_pu.',
      },
      {
        heading: '2. DC Offset & Breaker Breaking vs Making Capacity',
        body: 'Because fault inductance X >> R, interrupting at random phase creates a decaying DC offset i_dc(t) = -I_m sin(θ - φ) e^{-t/τ}. Peak asymmetrical making current reaches ~2.55 × I_sym,rms (per IEC 60909 with κ ≈ 1.8).',
      },
    ],
    mathematicalDerivations: [
      {
        title: 'Base Impedance & Base Change Derivation',
        steps: [
          '3-phase base current: I_base = S_base / (√3 V_base,LL).',
          'Base impedance (line-to-neutral): Z_base = V_LN / I_base = (V_base,LL / √3) / (S_base / √3 V_base,LL) = V_base,LL² / S_base.',
          'Since Z_pu = Z_actual / Z_base = Z_actual × S_base / V_base²:',
          'Z_pu,new = Z_pu,old × (S_base,new / S_base,old) × (V_base,old / V_base,new)².',
        ],
      },
    ],
    diagramSpec: {
      diagramType: 'eee_phasor_fault',
      title: 'Substation Per-Unit Equivalent, 3-Phase Phasors & Fault Current DC Offset',
      caption: 'Left: 33/11 kV per-unit impedance diagram. Right: 120° balanced phasors + asymmetrical fault current envelope.',
      annotations: ['Z_base = V_LL² / S_base', 'I_base = S_base / (√3 V_LL)', 'I_f = V / (Z_grid + Z_tx)', 'I_peak ≈ 2.55 I_sym'],
    },
    solvedNumerical: {
      title: '3-Phase Short-Circuit Current at an 11 kV Substation Bus',
      given: '33 kV grid source fault level = 500 MVA (X/R >> 1). Step-down transformer: 10 MVA, 33/11 kV, %Z = 8% (X ≈ 0.08 pu on 10 MVA). Choose S_base = 100 MVA.',
      toFind: 'Symmetrical 3-phase fault current (kA) and fault MVA at the 11 kV bus.',
      formulaUsed: 'X_grid,pu = S_base / MVA_sc;  X_tx,pu,new = X_tx,old × (S_base / S_tx);  I_sc = I_base / X_total,pu',
      stepByStepSolution: [
        'Grid source impedance on 100 MVA base: X_grid,pu = 100 / 500 = 0.20 pu.',
        'Transformer impedance on 100 MVA base: X_tx,pu = 0.08 × (100 / 10) = 0.80 pu.',
        'Total Thevenin impedance at 11 kV bus: X_th,pu = 0.20 + 0.80 = 1.00 pu.',
        'Fault MVA = S_base / X_th,pu = 100 / 1.00 = 100 MVA.',
        'Base current at 11 kV: I_base = 100×10^6 / (√3 × 11,000) = 5,248.6 A = 5.25 kA.',
        'Symmetrical fault current I_sc = 5.25 kA / 1.00 = 5.25 kA (use >= 25 kA standard 11 kV breaker!).',
      ],
      finalAnswer: 'Fault Level = 100 MVA; I_sc,sym = 5.25 kA (Peak asymmetrical ≈ 13.4 kA).',
      engineeringSanityCheck: 'Notice the transformer impedance (0.80 pu) dominates and limits fault current! Parallel transformers cut X_tx in half and nearly double I_sc.',
    },
    industryExample: 'Before paralleling two 10 MVA transformers in an industrial plant, engineers verify busbar short-circuit rating (e.g. 25 kA vs 31.5 kA) because parallel operation nearly doubles fault current.',
    commonMistakes: [
      'Mixing line-to-neutral and line-to-line voltages inside √3 and V²/S formulas.',
      'Forgetting to convert transformer %Z from its own MVA nameplate onto the system S_base.',
    ],
    advancedInsights: 'Inverter-based resources (solar/wind) cannot supply 5–6x fault current like synchronous machines—they cap at 1.1–1.2x rated current, requiring directional/distance/differential relays instead of simple overcurrent.',
    formulaSheet: [
      { label: 'Z_base (3-Phase)', expr: 'V_LL² / S_3φ' },
      { label: 'Source Pu Impedance', expr: 'X_s,pu = S_base / MVA_sc' },
      { label: 'IEC 60909 Sym. Current', expr: 'I_k″ = (c · U_n) / (√3 · Z_k)' },
    ],
    interviewExplainer: 'In 60 seconds: "Per-unit normalizes impedances to a common MVA base so transformers turn into simple series reactances without turns ratios. Adding grid source impedance and transformer impedance in per-unit immediately gives Thevenin fault MVA and breaker kA duty."',
    quiz: [
      {
        id: 'q-eee-1',
        prompt: 'A 20 MVA transformer has X = 0.10 pu on its own base. What is its reactance on a 100 MVA system base (same voltage)?',
        options: ['0.02 pu', '0.10 pu', '0.50 pu', '2.00 pu'],
        correctIndex: 2,
        explanation: 'Z_new = 0.10 × (100 / 20) = 0.50 pu.',
      },
    ],
  },

  'top-eee-protection': {
    notebookStyle: 'ruled_lab',
    notebookTab: 'Electrical · Protection Coordination & TCC',
    estimatedReadMinutes: 17,
    highlightedDefinitions: [
      { term: 'IEC Standard Inverse IDMT Curve', definition: 't = 0.14 × TMS / ((I / I_pickup)^{0.02} - 1). Higher fault current trips faster, enabling downstream-to-upstream time grading.', color: 'yellow' },
      { term: 'Coordination Time Interval (CTI)', definition: 'Typical 0.25s–0.35s margin between downstream and upstream relays covering breaker opening time (~60ms), CT error, and relay overshoot.', color: 'olive' },
    ],
    fundamentalsToAdvanced: [
      {
        heading: '1. Selectivity vs Speed Trade-off',
        body: 'Fault on Feeder-1 must trip ONLY Feeder-1 breaker while keeping the 11 kV Incomer closed so healthy feeders stay online. If Feeder-1 breaker fails, the Incomer trips after CTI ≈ 0.30s as backup.',
      },
    ],
    mathematicalDerivations: [
      {
        title: 'IDMT Relay Grading Calculation',
        steps: [
          '1. Pick Plug Setting (PS) > 1.15 × I_load,max (avoid overload nuisance trip) and < I_fault,min / 1.5.',
          '2. Plug Setting Multiplier: PSM = I_fault / (CT_primary × PS).',
          '3. Compute downstream trip time t_down at maximum downstream fault current.',
          '4. Target upstream trip time t_up >= t_down + 0.30 s → solve TMS_up.',
        ],
      },
    ],
    diagramSpec: {
      diagramType: 'eee_tcc_curve',
      title: 'Time-Current Characteristic (TCC) Coordination Curve',
      caption: 'Log-log plot showing Feeder 51/50 curve graded 0.30s below Incomer 51 curve and Transformer Thermal Damage Curve.',
      annotations: ['CTI >= 0.30 s', 'Feeder Relay (TMS=0.1)', 'Incomer Relay (TMS=0.25)', 'Transformer Thermal Limit'],
    },
    solvedNumerical: {
      title: 'IEC Standard Inverse Relay TMS Coordination',
      given: 'Feeder CT = 400/1 A, I_pickup = 1.0 × CT = 400 A, TMS_feeder = 0.10. Max fault at feeder = 4,000 A. Incomer CT = 800/1 A, I_pickup = 1.0 × CT = 800 A. Required CTI = 0.30 s.',
      toFind: 'Feeder trip time at 4,000 A and required Incomer TMS.',
      formulaUsed: 't = 0.14 × TMS / (PSM^{0.02} - 1)',
      stepByStepSolution: [
        'Feeder PSM = 4,000 / 400 = 10.0.',
        '10^{0.02} - 1 = 1.04713 - 1 = 0.04713.',
        't_feeder = (0.14 × 0.10) / 0.04713 = 0.297 s.',
        'Target t_incomer = 0.297 + 0.300 = 0.597 s at 4,000 A.',
        'Incomer PSM = 4,000 / 800 = 5.0 → 5^{0.02} - 1 = 0.03271.',
        'TMS_incomer = (0.597 × 0.03271) / 0.14 = 0.1395 → choose TMS = 0.15.',
      ],
      finalAnswer: 't_feeder = 0.297 s; select Incomer TMS = 0.15 (gives t_incomer = 0.642 s, CTI = 0.345 s).',
      engineeringSanityCheck: 'Always verify at BOTH maximum fault and minimum end-of-line fault so curves never cross!',
    },
    industryExample: 'In data centers, mis-coordinated upstream breakers during a single rack PDU short can drop an entire 10 MW hall instead of isolating the branch breaker.',
    commonMistakes: ['Setting instantaneous (50) pickup lower than downstream transformer inrush or motor locked-rotor current.'],
    advancedInsights: 'Zone-selective interlocking (ZSI) lets downstream relays send a blocking signal upstream via fiber/wire, slashing bus fault clearing from 0.4s down to 0.05s.',
    formulaSheet: [
      { label: 'IEC SI Curve', expr: 't = 0.14 · TMS / (PSM^{0.02} - 1)' },
      { label: 'IEC VI Curve', expr: 't = 13.5 · TMS / (PSM - 1)' },
    ],
    interviewExplainer: 'In 60 seconds: "Protection coordination grades downstream and upstream relays on a log-log TCC plot with a ~0.3s Coordination Time Interval so the closest breaker isolates a fault first, while upstream relays stay strictly below the transformer thermal damage curve."',
    quiz: [
      {
        id: 'q-prot-1',
        prompt: 'Why do we maintain a ~0.30s Coordination Time Interval (CTI) between feeder and incomer overcurrent relays?',
        options: [
          'To let the fault clear itself',
          'To account for breaker mechanical opening time, CT accuracy errors, and relay overshoot',
          'To save copper in CTs',
          'Because digital relays cannot measure under 0.3s',
        ],
        correctIndex: 1,
        explanation: 'Breaker opening (~50-80ms), relay overshoot/measuring error, and safety margin require ~0.25-0.35s.',
      },
    ],
  },

  // ==================== ECE (VLSI & EMBEDDED) ====================
  'top-vlsi-sta': {
    notebookStyle: 'circuit_pad',
    notebookTab: 'ECE · VLSI Static Timing Analysis (STA)',
    estimatedReadMinutes: 18,
    highlightedDefinitions: [
      { term: 'Setup Check (Next Clock Edge)', definition: 'T_clk + T_skew >= T_cq + T_comb,max + T_setup + T_uncertainty. Depends directly on clock period T_clk!', color: 'yellow' },
      { term: 'Hold Check (Same Clock Edge)', definition: 'T_cq,min + T_comb,min >= T_hold + T_skew + T_uncertainty. Independent of clock frequency!', color: 'coral' },
    ],
    fundamentalsToAdvanced: [
      {
        heading: '1. Launch Edge vs Capture Edge Intuition',
        body: 'Data launched by FF1 at t = 0 must settle at FF2 D-pin at least T_setup BEFORE the next active edge at t = T_clk (Setup check at Slow/SS/High-Temp corner). Simultaneously, new data launched at t = 0 must NOT overwrite the previous value still being sampled by FF2 at the SAME edge t = 0 (Hold check at Fast/FF/Low-Temp corner).',
      },
      {
        heading: '2. Positive vs Negative Clock Skew Effects',
        body: 'Positive skew (capture clock arrives LATER than launch clock) HELPS setup by giving data extra travel time, but HURTS hold by delaying the capture sampling window. Negative skew has the exact opposite effect.',
      },
    ],
    mathematicalDerivations: [
      {
        title: 'Setup & Hold Slack Equations & Maximum Frequency f_max',
        steps: [
          'Data Arrival Time (Setup): T_arr = T_launch_clk + T_cq,max + T_comb,max.',
          'Data Required Time (Setup): T_req = T_clk + T_capture_clk - T_setup - T_uncert.',
          'Setup Slack = T_req - T_arr = T_clk + T_skew - T_cq,max - T_comb,max - T_setup - T_uncert >= 0.',
          'Hold Slack = (T_launch_clk + T_cq,min + T_comb,min) - (T_capture_clk + T_hold + T_uncert) >= 0.',
          'Minimum period: T_min = T_cq,max + T_comb,max + T_setup + T_uncert - T_skew  =>  f_max = 1 / T_min.',
        ],
      },
    ],
    diagramSpec: {
      diagramType: 'ece_sta_timing',
      title: 'FF1 → Combinational Logic → FF2 Path & Setup/Hold Timing Window',
      caption: 'Clock skew (t_clk2 - t_clk1), setup arrival/required slack, and hold race window.',
      annotations: ['T_cq (clk-to-Q)', 'T_comb', 'T_skew = t_c2 - t_c1', 'Setup Margin (Next Edge)', 'Hold Margin (Same Edge)'],
    },
    solvedNumerical: {
      title: 'Pipeline f_max and Hold Slack Calculation with Clock Skew',
      given: 'T_cq = 0.20 ns (min 0.12 ns), T_comb = 1.45 ns (min 0.25 ns), T_setup = 0.15 ns, T_hold = 0.18 ns, Clock Skew T_skew = +0.10 ns (capture arrives 0.10 ns late), Jitter uncertainty = 0.05 ns.',
      toFind: '1) Maximum operating frequency f_max; 2) Hold slack check.',
      formulaUsed: 'T_min = T_cq,max + T_comb,max + T_setup + T_uncert - T_skew;  Hold Slack = T_cq,min + T_comb,min - T_hold - T_skew - T_uncert',
      stepByStepSolution: [
        'T_min = 0.20 + 1.45 + 0.15 + 0.05 - 0.10 = 1.75 ns.',
        'f_max = 1 / (1.75 × 10^{-9}) = 571.4 MHz.',
        'Hold Slack = 0.12 + 0.25 - 0.18 - 0.10 - 0.05 = +0.04 ns (>= 0, barely passes!).',
        'Notice: If T_skew increases to +0.18 ns, Hold Slack becomes -0.04 ns (VIOLATION) regardless of clock speed!',
      ],
      finalAnswer: 'f_max = 571.4 MHz; Hold Slack = +0.04 ns (Pass, tight margin).',
      engineeringSanityCheck: 'Fixing hold violation adds delay buffers on the fast data path (increasing T_comb,min); fixing setup splits logic with pipeline registers or upsizes cells.',
    },
    industryExample: 'In physical design (Innovus / ICC2), engineers fix setup violations BEFORE clock tree synthesis (CTS) and fix hold violations AFTER CTS once real clock skews are known across all PVT corners.',
    commonMistakes: [
      'Trying to fix a post-silicon hold failure by lowering the chip clock frequency (it never works!).',
      'Testing setup at FF corner instead of SS/high-temp corner.',
    ],
    advancedInsights: 'On-Chip Variation (OCV) and AOCV/POCV derate launch and capture clock paths asymmetrically so random transistor mismatch never violates hold in mass production.',
    formulaSheet: [
      { label: 'Setup Slack', expr: 'T_clk + T_skew - T_cq - T_comb - T_su - T_unc' },
      { label: 'Hold Slack', expr: 'T_cq,min + T_comb,min - T_skew - T_hd - T_unc' },
    ],
    interviewExplainer: 'In 60 seconds: "Setup checks that data reaches the capture flop before the NEXT clock edge, so slowing the clock fixes setup. Hold checks that new data does not race through and corrupt the value being captured on the SAME clock edge—so hold is frequency-independent and requires inserting delay buffers."',
    quiz: [
      {
        id: 'q-sta-1',
        prompt: 'A chip fails timing on a testbench at 100 MHz, and STILL fails when slowed to 10 MHz. What type of timing violation is this?',
        options: ['Setup violation', 'Hold violation', 'False path', 'Clock gating power error'],
        correctIndex: 1,
        explanation: 'Hold violations occur on the same clock edge and are independent of clock period T_clk.',
      },
    ],
  },

  'top-vlsi-cdc': {
    notebookStyle: 'circuit_pad',
    notebookTab: 'ECE · Clock Domain Crossing & Async FIFO',
    estimatedReadMinutes: 19,
    highlightedDefinitions: [
      { term: 'Metastability & 2-FF Synchronizer', definition: 'When a signal violates setup/hold at an async flop, output hovers between 0 and 1. A 2-FF chain resolves metastability exponentially: MTBF ∝ e^{T_resolve / τ}.', color: 'yellow' },
      { term: 'Why Gray Code for Multi-Bit Pointers', definition: 'Adjacent Gray values differ by ONLY 1 bit (011 → 010). Even if a transition is sampled mid-skew, the synchronized pointer equals either old or new—never a wild corrupted jump!', color: 'olive' },
    ],
    fundamentalsToAdvanced: [
      {
        heading: '1. Why Single-Bit 2-FF Fails for Multi-Bit Buses',
        body: 'Synchronizing a binary bus like 0111 → 1000 independently through 2-FF synchronizers can sample bit skew and produce 1111 or 0000! Either use Gray coding (for sequential counters like FIFO pointers) or a handshake / mux-recirculation scheme.',
      },
    ],
    mathematicalDerivations: [
      {
        title: 'Asynchronous FIFO Minimum Depth Sizing',
        steps: [
          'Burst length B words written at f_w; read clock f_r.',
          'Burst duration T_burst = B / f_w.',
          'Words read during burst = T_burst × f_r = B (f_r / f_w).',
          'Minimum Depth D_min >= B - B (f_r / f_w) = B (1 - f_r / f_w) (round up to next power of 2 for Gray wrapping!).',
        ],
      },
    ],
    diagramSpec: {
      diagramType: 'ece_async_fifo',
      title: 'Dual-Clock Gray-Coded Asynchronous FIFO Architecture',
      caption: 'Write Pointer (Bin → Gray) → 2-FF Sync into Read Domain → Empty Compare; Read Pointer (Bin → Gray) → 2-FF Sync into Write Domain → Full Compare.',
      annotations: ['wptr_gray → 2-FF Sync', 'Full: MSB & MSB-1 inverted', 'Empty: rgray == wgray_sync', 'Depth = 2^n'],
    },
    solvedNumerical: {
      title: 'Minimum Async FIFO Depth for Asymmetric Burst',
      given: 'Write clock f_w = 100 MHz, burst size B = 120 words back-to-back (1 word/cycle), Read clock f_r = 75 MHz (reads 1 word/cycle).',
      toFind: 'Minimum FIFO depth (rounded to power of 2 for clean Gray wrap).',
      formulaUsed: 'D_min = B × (1 - f_r / f_w)',
      stepByStepSolution: [
        'Burst duration = 120 / 100 MHz = 1.20 µs.',
        'Words drained during burst = 1.20 µs × 75 MHz = 90 words.',
        'Peak occupancy = 120 - 90 = 30 words.',
        'Add 2-cycle sync latency margin → 32 words (power of 2: 2^5 = 32, or 64 with extra burst margin).',
      ],
      finalAnswer: 'Peak occupancy = 30 words → Choose Depth = 32 (or 64 if idle gap is small).',
      engineeringSanityCheck: 'Gray code FIFO pointers strictly require power-of-2 depths so wrap-around from 2^n-1 to 0 flips only the MSB!',
    },
    industryExample: 'In SoC PCIe / Ethernet MAC blocks, RX FIFO depth is sized precisely for worst-case clock PPM drift + burst size + 2-FF synchronizer round-trip delay.',
    commonMistakes: ['Passing combinational logic BEFORE the first synchronizer FF (glitches increase metastability probability!).'],
    advancedInsights: 'Full condition in Gray space compares inverted top TWO MSBs while lower bits match: wgray_next == {~rgray_sync[N:N-1], rgray_sync[N-2:0]}.',
    formulaSheet: [
      { label: 'FIFO Depth', expr: 'D >= B(1 - f_r / f_w)' },
      { label: 'Binary → Gray', expr: 'G = B ^ (B >> 1)' },
    ],
    interviewExplainer: 'In 60 seconds: "Binary buses cannot cross async clocks through 2-FF chains because bit skew creates invalid intermediate values. In an async FIFO we convert pointers to Gray code so only 1 bit changes per step, synchronize across 2-FF chains, and size power-of-2 depth from burst rate mismatch."',
    quiz: [
      {
        id: 'q-cdc-1',
        prompt: 'Why must an async FIFO using standard Gray-coded pointers have a power-of-2 depth?',
        options: [
          'BRAM only exists in powers of 2',
          'Gray code wraps from max count back to 0 with only 1 bit transition ONLY at powers of 2',
          'To avoid setup violations',
          'To double read bandwidth',
        ],
        correctIndex: 1,
        explanation: 'At 2^n depth, wrapping from 2^n-1 (100...0) to 0 (000...0) changes only the MSB.',
      },
    ],
  },

  'top-emb-c': {
    notebookStyle: 'circuit_pad',
    notebookTab: 'Embedded · Bare-Metal C & Memory Map',
    estimatedReadMinutes: 17,
    highlightedDefinitions: [
      { term: 'volatile Qualifier', definition: 'Forces the compiler to emit actual load/store memory instructions on every access—preventing register caching of hardware registers or ISR-modified flags.', color: 'yellow' },
      { term: 'MCU Memory Sections (.text / .rodata / .data / .bss)', definition: '.text & .rodata live in Flash; .data (initialized globals) is copied from Flash to SRAM by startup code; .bss (zero-init) is zeroed in SRAM before main().', color: 'olive' },
    ],
    fundamentalsToAdvanced: [
      {
        heading: '1. Why Register Polling Loops Break Under -O2 Without volatile',
        body: 'If you write `while ((*REG & 1) == 0);` using a non-volatile pointer, GCC -O2 hoists `*REG` out of the loop, reads it ONCE, and turns it into an infinite `while(1)`! `volatile uint32_t *` tells the compiler the value can change asynchronously outside the normal C execution flow.',
      },
      {
        heading: '2. Lock-Free SPSC Ring Buffer for UART/DMA ISRs',
        body: 'In a single-producer (ISR writes head) single-consumer (main loop reads tail) circular buffer of power-of-2 size N, keeping head and tail separate avoids disabling interrupts during data reads—eliminating dropped UART bytes.',
      },
    ],
    mathematicalDerivations: [
      {
        title: 'Power-of-2 Ring Buffer Index Wrapping Without Modulo Division',
        steps: [
          'Cortex-M0/M3 without fast hardware modulo wastes cycles on `% N`.',
          'Choose capacity N = 2^k (e.g., 256).',
          'Next index: next = (idx + 1) & (N - 1).',
          'Buffer Full (leaving 1 slot empty): ((head + 1) & (N - 1)) == tail.',
          'Buffer Empty: head == tail.',
        ],
      },
    ],
    diagramSpec: {
      diagramType: 'ece_embedded_memory',
      title: 'ARM Cortex-M Flash/SRAM Memory Map & ISR Ring Buffer',
      caption: 'Flash (.text, .rodata, .data LMA) → SRAM (.data VMA, .bss, Heap, Stack ↓) + Peripheral MMIO (0x4000_0000).',
      annotations: ['Flash: 0x0800_0000 (.text)', 'SRAM: 0x2000_0000 (.data/.bss)', 'Stack grows downward', 'MMIO: volatile uint32_t*'],
    },
    solvedNumerical: {
      title: 'UART ISR Ring Buffer Sizing at 921,600 bps',
      given: 'UART runs at 921,600 bps (8N1 = 10 bits/byte). Main loop processes telemetry every 5 ms worst-case.',
      toFind: 'Byte arrival rate and minimum power-of-2 ring buffer size with 2x safety margin.',
      formulaUsed: 'Byte rate = Baud / 10;  Min bytes = Rate × T_latency',
      stepByStepSolution: [
        'Byte rate = 921,600 / 10 = 92,160 bytes/sec ≈ 92.16 bytes/ms.',
        'Bytes arriving in 5 ms worst-case loop = 92.16 × 5 = 460.8 bytes.',
        'Apply 2x margin = 922 bytes → choose N = 1,024 bytes (2^{10}).',
      ],
      finalAnswer: '92.2 bytes/ms arrival → Use 1,024-byte power-of-2 ring buffer (or DMA circular buffer).',
      engineeringSanityCheck: 'At 921.6 kbps, firing an interrupt per byte invokes 92,160 ISRs/sec—switch to DMA + IDLE-line interrupt to cut CPU load by 95%!',
    },
    industryExample: 'Automotive ECU firmware enforces MISRA-C (no dynamic malloc after init) and reserves explicit stack guard patterns (0xDEADBEEF) to detect stack-heap collisions during HIL testing.',
    commonMistakes: [
      'Calling malloc/printf inside an ISR (non-reentrant, breaks heap locks and blows interrupt latency).',
      'Assuming volatile alone makes `counter++` safe between ISR and main thread (read-modify-write needs `__disable_irq()` or LDREX/STREX).',
    ],
    advancedInsights: 'Memory barriers (`__DMB()`) ensure ring buffer data writes commit to SRAM BEFORE the producer updates `head` on weakly ordered cores like Cortex-M7.',
    formulaSheet: [
      { label: 'Bit Set', expr: 'REG |= (1U << n)' },
      { label: 'Bit Clear', expr: 'REG &= ~(1U << n)' },
      { label: 'Power-of-2 Wrap', expr: '(idx + 1) & (N - 1)' },
    ],
    interviewExplainer: 'In 60 seconds: "Volatile prevents compiler register caching on MMIO registers and ISR flags, though read-modify-write still requires atomic critical sections. Understanding Flash vs SRAM linker sections and lock-free SPSC ring buffers or DMA keeps real-time firmware deterministic."',
    quiz: [
      {
        id: 'q-emb-1',
        prompt: 'Which memory section stores an uninitialized global array `uint8_t rx_buf[512];` in Flash vs RAM?',
        options: [
          'Stored in Flash and copied to RAM',
          'Takes zero bytes of Flash image; zero-initialized in SRAM (.bss) at startup',
          'Allocated on the Heap',
          'Stored in .rodata',
        ],
        correctIndex: 1,
        explanation: '.bss holds zero-initialized globals; startup code zeroes that SRAM range without storing 512 zeros in Flash.',
      },
    ],
  },

  'top-emb-rtos': {
    notebookStyle: 'circuit_pad',
    notebookTab: 'Embedded · FreeRTOS & Bus Timing',
    estimatedReadMinutes: 17,
    highlightedDefinitions: [
      { term: 'Priority Inversion', definition: 'Low-priority task L holds mutex M, preempted by medium-priority CPU-bound task M2, starving high-priority task H waiting on M. Solved by Priority Inheritance (built into FreeRTOS Mutexes, NOT binary semaphores!).', color: 'yellow' },
      { term: 'I2C Open-Drain Pull-Up Sizing', definition: 'R_min >= (V_dd - V_OL)/I_OL (sink limit); R_max <= t_r / (0.8473 × C_bus) (rise-time RC limit).', color: 'olive' },
    ],
    fundamentalsToAdvanced: [
      {
        heading: '1. Mutex vs Binary Semaphore in Real-Time Systems',
        body: 'Binary semaphores are for signaling (e.g., ISR notifies task via `xSemaphoreGiveFromISR`) and have NO ownership or priority inheritance. Mutexes enforce ownership (only the taker unlocks) and temporarily boost the holder’s priority to prevent priority inversion.',
      },
    ],
    mathematicalDerivations: [
      {
        title: 'I2C Pull-Up Resistor Bounds',
        steps: [
          'At Fast Mode (400 kHz), I2C spec max rise time t_r = 300 ns.',
          'From 0.3 V_dd to 0.7 V_dd RC charging: t_r = R_p C_bus ln(0.7/0.3) = 0.8473 R_p C_bus.',
          'Therefore R_max = t_r / (0.8473 × C_bus).',
          'Lower bound from max sink current (3 mA at V_OL = 0.4V): R_min = (V_dd - 0.4) / 0.003.',
        ],
      },
    ],
    diagramSpec: {
      diagramType: 'ece_rtos_i2c',
      title: 'Priority Inversion Timeline & SPI/I2C Timing Diagram',
      caption: 'Top: Priority inheritance rescues Task H from Task M2 starvation. Bottom: I2C START/ADDR/ACK open-drain rise time.',
      annotations: ['Task H blocked on Mutex', 'Task L boosted to H priority', 'I2C R_max = t_r / (0.8473 C_bus)', 'CPOL / CPHA Sampling Edge'],
    },
    solvedNumerical: {
      title: '400 kHz Fast-Mode I2C Pull-Up Resistor Design',
      given: 'V_dd = 3.3 V, total PCB + trace + pin capacitance C_bus = 150 pF, max sink current I_OL = 3 mA (at V_OL = 0.4 V), max t_r = 300 ns.',
      toFind: 'Valid range [R_min, R_max] for I2C pull-up resistors.',
      formulaUsed: 'R_min = (V_dd - V_OL)/I_OL;  R_max = t_r / (0.8473 × C_bus)',
      stepByStepSolution: [
        'R_min = (3.3 - 0.4) / 0.003 = 966.7 Ω.',
        'R_max = 300×10^{-9} / (0.8473 × 150×10^{-12}) = 2,360 Ω.',
        'Valid range: 1.0 kΩ to 2.2 kΩ (standard 10 kΩ pull-ups fail 400 kHz rise time!).',
      ],
      finalAnswer: 'Valid range: 967 Ω – 2,360 Ω → Select 1.8 kΩ or 2.2 kΩ.',
      engineeringSanityCheck: 'Using lazy 10 kΩ pull-ups on a 150 pF bus yields t_r ≈ 1.27 µs—corrupting 400 kHz data bits!',
    },
    industryExample: 'Mars Pathfinder famously experienced spacecraft watchdog resets in 1997 due to priority inversion on an un-inherited mutex—resolved in flight by flipping the priority-inheritance flag!',
    commonMistakes: ['Attempting to take a Mutex inside an ISR (mutexes cannot be taken/given from interrupts in FreeRTOS).'],
    advancedInsights: 'Keep SPI DMA buffers cache-aligned (32-byte aligned on Cortex-M7) and invalidate D-cache after DMA RX completion to avoid stale sensor data.',
    formulaSheet: [
      { label: 'I2C R_max', expr: 't_r / (0.8473 · C_bus)' },
      { label: 'I2C R_min', expr: '(V_dd - V_OL) / I_OL' },
    ],
    interviewExplainer: 'In 60 seconds: "Use binary semaphores for ISR-to-task signaling and Mutexes for shared-resource locking because Mutexes support priority inheritance to prevent medium-priority tasks from starving high-priority threads. On hardware buses, size I2C pull-ups from C_bus rise time rather than always guessing 10 kΩ."',
    quiz: [
      {
        id: 'q-rtos-1',
        prompt: 'What happens if you increase I2C bus capacitance from 50 pF to 200 pF while keeping 10 kΩ pull-ups at 400 kHz?',
        options: [
          'Pull-up current increases',
          'Rising edges round off too slowly (RC > 300ns), causing NACKs or bit errors',
          'SPI clock drifts',
          'Flash memory corrupts',
        ],
        correctIndex: 1,
        explanation: 't_r = 0.8473 × 10k × 200pF = 1,695 ns >> 300 ns spec limit.',
      },
    ],
  },

  // ==================== AEROSPACE ====================
  'top-aero-liftdrag': {
    notebookStyle: 'blueprint_slate',
    notebookTab: 'Aerospace · Aerodynamics & Wing Theory',
    estimatedReadMinutes: 19,
    highlightedDefinitions: [
      { term: 'Induced Drag C_Di', definition: 'C_Di = C_L² / (π · e · AR). Tip vortices tilt local lift vector backward (downwash). High Aspect Ratio (AR = b²/S) slashes induced drag!', color: 'yellow' },
      { term: 'Breguet Range Equation (Jet vs Prop)', definition: 'Prop: R = (η_p / c_p)(L/D) ln(W_i/W_f); Jet: R ∝ (V/c_t)(L/D) ln(W_i/W_f). Maximum L/D directly maximizes range!', color: 'olive' },
    ],
    fundamentalsToAdvanced: [
      {
        heading: '1. Parasitic vs Induced Drag Crossover & Minimum Power Speed',
        body: 'Total drag C_D = C_D0 + C_L²/(π e AR). At high speed, parasitic drag (∝ V²) dominates; at low speed near stall, induced drag (∝ 1/V²) dominates. Maximum L/D occurs precisely where C_D0 = C_Di!',
      },
      {
        heading: '2. Boundary Layer Separation & Reynolds Number Effects',
        body: 'Adverse pressure gradient behind the suction peak slows boundary-layer fluid until (∂u/∂y)_wall = 0 (separation → stall). Turbulent boundary layers carry higher near-wall momentum and resist separation longer than laminar layers.',
      },
    ],
    mathematicalDerivations: [
      {
        title: 'Proof that (L/D)_max Occurs When Parasitic Drag Equals Induced Drag',
        steps: [
          'C_D(C_L) = C_D0 + k C_L², where k = 1 / (π e AR).',
          'Minimize D/L = C_D / C_L = C_D0 / C_L + k C_L.',
          'Differentiate w.r.t. C_L and set to zero: -C_D0 / C_L² + k = 0.',
          'Therefore: C_D0 = k C_L² = C_Di  =>  C_L,opt = √(C_D0 / k), and (L/D)_max = 1 / (2 √(k C_D0)).',
        ],
      },
    ],
    diagramSpec: {
      diagramType: 'aero_airfoil_polar',
      title: 'Airfoil Pressure Distribution (Cp), Boundary Layer & Drag Polar',
      caption: 'Left: Suction peak & adverse pressure gradient on upper surface. Right: Parasitic (C_D0) vs Induced (C_Di) drag crossover at (L/D)_max.',
      annotations: ['Suction Peak (-Cp)', 'Transition & Separation', 'C_D0 = C_Di at (L/D)_max', 'C_Di = C_L² / (π e AR)'],
    },
    solvedNumerical: {
      title: 'Maximum L/D Ratio and Optimal Cruise C_L for a Reconnaissance UAV',
      given: 'Wing area S = 2.4 m², span b = 4.8 m, Oswald efficiency e = 0.82, zero-lift drag coefficient C_D0 = 0.022.',
      toFind: 'Aspect Ratio AR, k factor, optimal cruise C_L, and (L/D)_max.',
      formulaUsed: 'AR = b²/S;  k = 1/(π e AR);  C_L,opt = √(C_D0/k);  (L/D)_max = C_L,opt / (2 C_D0)',
      stepByStepSolution: [
        'AR = 4.8² / 2.4 = 23.04 / 2.4 = 9.6.',
        'k = 1 / (π × 0.82 × 9.6) = 1 / 24.73 = 0.0404.',
        'C_L,opt = √(0.022 / 0.0404) = √0.5446 = 0.738.',
        'At optimal cruise, C_D = 2 × C_D0 = 0.044 → (L/D)_max = 0.738 / 0.044 = 16.77.',
      ],
      finalAnswer: 'AR = 9.6; C_L,opt = 0.738; (L/D)_max = 16.8.',
      engineeringSanityCheck: 'Wait: (L/D)_max for max endurance (minimum sink power) maximizes C_L^{3/2}/C_D where C_Di = 3 C_D0 — slower than max range speed!',
    },
    industryExample: 'Commercial airliners add blended winglets to increase effective AR (raising Oswald factor e and cutting C_Di by ~4–5%) without exceeding airport gate span limits.',
    commonMistakes: ['Confusing max range speed (max C_L/C_D) with max endurance speed (max C_L^{3/2}/C_D for props).'],
    advancedInsights: 'In CFD at Re < 5×10^5 (UAVs/drones), standard fully-turbulent k-omega SST can miss laminar separation bubbles—use γ-Re_θ transition SST instead.',
    formulaSheet: [
      { label: 'Induced Drag', expr: 'C_Di = C_L² / (π e AR)' },
      { label: 'Max L/D', expr: '1 / (2 √(k C_D0))' },
      { label: 'First Cell Height (y+=1)', expr: 'y ≈ y+ μ / (ρ u_τ)' },
    ],
    interviewExplainer: 'In 60 seconds: "Finite wings shed tip vortices causing downwash and induced drag proportional to C_L²/(π e AR). On the drag polar, maximum lift-to-drag ratio—and thus jet/prop range efficiency—occurs precisely where parasitic drag equals induced drag."',
    quiz: [
      {
        id: 'q-aero-1',
        prompt: 'At the flight speed that maximizes Lift-to-Drag ratio (L/D)_max, what is the relationship between C_D0 and C_Di?',
        options: ['C_Di = 3 C_D0', 'C_Di = C_D0', 'C_Di = 0', 'C_Di = 0.5 C_D0'],
        correctIndex: 1,
        explanation: 'Setting d(C_D/C_L)/dC_L = 0 proves C_D0 = k C_L² = C_Di at (L/D)_max.',
      },
    ],
  },

  'top-aero-nozzle': {
    notebookStyle: 'blueprint_slate',
    notebookTab: 'Aerospace · Compressible Flow & Propulsion',
    estimatedReadMinutes: 17,
    highlightedDefinitions: [
      { term: 'Area-Velocity Relation (dA/A = (M² - 1) dV/V)', definition: 'Subsonic (M < 1): converging duct accelerates flow. Supersonic (M > 1): DIVERGING duct is required to accelerate flow!', color: 'yellow' },
      { term: 'Choked Flow (M = 1 at Throat)', definition: 'Once P_b/P_0 <= (2/(γ+1))^{γ/(γ-1)} (= 0.5283 for γ=1.4), mass flow hits its maximum and upstream pressure drops cannot pass the sonic throat.', color: 'coral' },
    ],
    fundamentalsToAdvanced: [
      {
        heading: '1. De Laval Nozzle Regimes (Subsonic, Shocked, Over/Under-Expanded)',
        body: 'As nozzle back pressure lowers below critical, flow chokes at throat (M=1). Too high a back pressure creates a normal shock inside the diverging section (losing stagnation pressure P_0!). Optimal thrust occurs when P_exit = P_ambient.',
      },
    ],
    mathematicalDerivations: [
      {
        title: 'Isentropic Area-Mach & Choked Mass Flow Relations',
        steps: [
          'T_0 / T = 1 + ((γ - 1)/2) M².',
          'P_0 / P = (1 + ((γ - 1)/2) M²)^{γ/(γ-1)}.',
          'Area ratio: A / A* = (1/M) [ (2/(γ+1)) (1 + ((γ-1)/2) M²) ]^{(γ+1)/(2(γ-1))}.',
          'Choked mass flow: ṁ_max = (P_0 A* / √T_0) √(γ/R) (2/(γ+1))^{(γ+1)/(2(γ-1))}.',
        ],
      },
    ],
    diagramSpec: {
      diagramType: 'aero_nozzle_mach',
      title: 'Converging-Diverging Nozzle Pressure & Mach Profile Across Back Pressures',
      caption: 'Subsonic venturi curve vs Shocked diverging section vs Design Supersonic expansion (P_e = P_a).',
      annotations: ['Throat A* (M = 1)', 'Choked: P*/P0 = 0.528', 'Normal Shock Jump', 'Design Expansion M_e > 1'],
    },
    solvedNumerical: {
      title: 'Choked Rocket / Jet Nozzle Stagnation Conditions',
      given: 'Hot gas (γ = 1.4, R = 287 J/kg·K), Stagnation P_0 = 2.0 MPa, T_0 = 1,200 K, Throat area A* = 0.01 m².',
      toFind: 'Throat static temperature T*, static pressure P*, and choked mass flow rate ṁ.',
      formulaUsed: 'T*/T_0 = 2/(γ+1);  P*/P_0 = (2/(γ+1))^{γ/(γ-1)};  ṁ = ρ* A* a*',
      stepByStepSolution: [
        'T* = 1200 × (2 / 2.4) = 1,000 K.',
        'P* = 2.0 MPa × (2 / 2.4)^{3.5} = 2.0 × 0.5283 = 1.057 MPa.',
        'ρ* = P* / (R T*) = 1.057×10^6 / (287 × 1000) = 3.683 kg/m³.',
        'Sonic speed a* = √(γ R T*) = √(1.4 × 287 × 1000) = 633.9 m/s.',
        'ṁ = 3.683 × 0.01 × 633.9 = 23.35 kg/s.',
      ],
      finalAnswer: 'T* = 1,000 K; P* = 1.057 MPa; ṁ = 23.35 kg/s.',
      engineeringSanityCheck: 'Notice ṁ scales linearly with P_0 and A* and inversely with √T_0!',
    },
    industryExample: 'Sea-level rocket nozzles are intentionally slightly over-expanded at liftoff so they perform near-optimally as ambient pressure drops through ascent without severe flow separation at launch.',
    commonMistakes: ['Applying incompressible Bernoulli across a choked nozzle or normal shock (shocks are irreversible and drop P_0!).'],
    advancedInsights: 'If P_exit < 0.4 P_ambient, boundary layer shock-induced separation occurs inside the nozzle bell, causing dangerous side-loads at startup.',
    formulaSheet: [
      { label: 'Critical Pressure (γ=1.4)', expr: 'P*/P_0 = 0.5283' },
      { label: 'Thrust Equation', expr: 'F = ṁ V_e + (P_e - P_a) A_e' },
    ],
    interviewExplainer: 'In 60 seconds: "Because density drops faster than velocity rises above Mach 1, accelerating supersonic flow requires a diverging duct. Once throat Mach hits 1, mass flow chokes at 0.528 P_0 and downstream ambient pressure only sets whether shocks form or the plume expands cleanly."',
    quiz: [
      {
        id: 'q-noz-1',
        prompt: 'Why must a supersonic nozzle diverge after the throat?',
        options: [
          'To slow the gas down',
          'At M > 1, density drops faster than velocity rises, so area must increase to satisfy mass conservation ρAV = const',
          'To cool the exhaust wall',
          'To eliminate turbulence',
        ],
        correctIndex: 1,
        explanation: 'dA/A = (M² - 1) dV/V; for M > 1 and dV > 0, dA must be positive.',
      },
    ],
  },

  // ==================== CHEMICAL ENGINEERING ====================
  'top-chem-distillation': {
    notebookStyle: 'process_log',
    notebookTab: 'Chemical · VLE & Distillation Column Design',
    estimatedReadMinutes: 20,
    highlightedDefinitions: [
      { term: 'Relative Volatility α_AB', definition: 'α = (y_A/x_A) / (y_B/x_B). When α → 1 (pinch / azeotrope), simple distillation cannot separate the mixture and requires extractive/pressure-swing distillation.', color: 'yellow' },
      { term: 'Feed Thermal Quality q', definition: 'q = (H_V - H_F) / λ_vap. Saturated liquid: q=1 (vertical q-line); Saturated vapor: q=0 (horizontal q-line).', color: 'olive' },
      { term: 'Thermodynamic Package Selection', definition: 'Hydrocarbons/non-polar: Peng-Robinson or SRK. Polar/non-ideal/azeotropic (ethanol-water, MeOH-water): NRTL, UNIQUAC, or Wilson!', color: 'coral' },
    ],
    fundamentalsToAdvanced: [
      {
        heading: '1. Reflux Ratio Trade-Off: CapEx (Trays) vs OpEx (Reboiler Steam)',
        body: 'At Total Reflux (R = ∞), you need the minimum theoretical stages N_min (Fenske), but zero product leaves! At Minimum Reflux (R_min), operating lines pinch at the equilibrium curve requiring N = ∞ stages. Industry designs around R_opt ≈ 1.2–1.5 × R_min.',
      },
      {
        heading: '2. Murphree Efficiency & Column Hydraulics (Flooding vs Weeping)',
        body: 'Theoretical stages ÷ tray efficiency (~60–75%) = actual trays. Vapor velocity must stay between weeping limit (liquid dumps down holes) and jet/downcomer flooding (liquid backs up the column).',
      },
    ],
    mathematicalDerivations: [
      {
        title: 'McCabe-Thiele Rectifying & Stripping Operating Lines',
        steps: [
          'Rectifying section mass balance (above feed): V y_{n+1} = L x_n + D x_D.',
          'Since V = L + D and Reflux Ratio R = L / D:',
          'Rectifying Line: y_{n+1} = [ R / (R + 1) ] x_n + x_D / (R + 1)  (hits y=x at x_D, y-intercept = x_D/(R+1)).',
          'q-line (feed intersection): y = [ q / (q - 1) ] x - z_F / (q - 1).',
          'Stripping Line connects q-line intersection with bottoms diagonal (x_B, x_B).',
        ],
      },
    ],
    diagramSpec: {
      diagramType: 'chem_pfd_mccabe',
      title: 'Distillation Column PFD + McCabe-Thiele x-y Stage Stepping Diagram',
      caption: 'Left: Column with Overhead Condenser, Reflux Drum, and Reboiler. Right: Equilibrium curve, q-line, Rectifying/Stripping lines, and theoretical stages.',
      annotations: ['Slope = R/(R+1)', 'Intercept = x_D/(R+1)', 'q-line (Feed)', 'Pinch at R_min', 'N_actual = N_th / η'],
    },
    solvedNumerical: {
      title: 'Rectifying Line, Minimum Reflux R_min & Steam Duty Estimate',
      given: 'Binary Benzene-Toluene feed z_F = 0.45 (saturated liquid, q = 1.0), Distillate x_D = 0.95, Bottoms x_B = 0.05. At x = 0.45, equilibrium vapor is y* = 0.67 (α ≈ 2.48). Feed flow F = 100 kmol/h.',
      toFind: '1) Distillate flow D; 2) Minimum reflux ratio R_min; 3) Vapor boil-up V at R = 1.4 R_min.',
      formulaUsed: 'F z_F = D x_D + (F - D) x_B;  R_min / (R_min + 1) = (x_D - y*) / (x_D - x_F);  V = (R + 1) D',
      stepByStepSolution: [
        'Overall & component balance: D = F (z_F - x_B)/(x_D - x_B) = 100 × (0.45 - 0.05)/(0.95 - 0.05) = 44.44 kmol/h (B = 55.56 kmol/h).',
        'Since q = 1.0, q-line is vertical at x = 0.45, intersecting equilibrium curve at (0.45, 0.67).',
        'Minimum rectifying slope = (0.95 - 0.67) / (0.95 - 0.45) = 0.28 / 0.50 = 0.56.',
        'R_min / (R_min + 1) = 0.56  =>  R_min = 0.56 / 0.44 = 1.273.',
        'Operating reflux R = 1.4 × 1.273 = 1.78.',
        'Rectifying vapor flow V = (1.78 + 1) × 44.44 = 123.5 kmol/h (directly sizes condenser & reboiler duty!).',
      ],
      finalAnswer: 'D = 44.44 kmol/h; R_min = 1.27; At R = 1.78, V = 123.5 kmol/h.',
      engineeringSanityCheck: 'Notice that increasing R from 1.78 to 3.5 saves only a few trays while nearly doubling steam & cooling-water OpEx!',
    },
    industryExample: 'In petrochemical aromatics complexes, adding a feed-bottoms cross-exchanger before the column cuts reboiler steam consumption by 20–30% with fast payback.',
    commonMistakes: [
      'Using Ideal / Peng-Robinson EOS for polar hydrogen-bonding systems like Ethanol-Water or Acetic Acid.',
      'Forgetting tray efficiency (Murphree) and stating theoretical stages as actual physical column height.',
    ],
    advancedInsights: 'When a mixture forms an azeotrope (y = x), McCabe-Thiele curves cross the 45° line; break it via Pressure-Swing Distillation (if azeotrope shifts with P) or Extractive/Azeotropic Distillation.',
    formulaSheet: [
      { label: 'Rectifying Line', expr: 'y = [R/(R+1)]x + x_D/(R+1)' },
      { label: 'q-line', expr: 'y = [q/(q-1)]x - z_F/(q-1)' },
      { label: 'Fenske N_min', expr: 'ln[(x_D/(1-x_D))((1-x_B)/x_B)] / ln(α_avg)' },
    ],
    interviewExplainer: 'In 60 seconds: "McCabe-Thiele balances vapor-liquid equilibrium against rectifying and stripping mass-balance lines. Operating near 1.3–1.5 times R_min balances capital tray count against reboiler steam cost, and picking the right VLE model—like NRTL for polar mixtures—is essential before trusting Aspen."',
    quiz: [
      {
        id: 'q-chem-1',
        prompt: 'What happens to required theoretical stages and reboiler energy as you increase Reflux Ratio R from R_min toward infinity?',
        options: [
          'Stages increase, energy decreases',
          'Stages decrease toward N_min, while reboiler/condenser energy increases toward infinity',
          'Both decrease',
          'Both stay constant',
        ],
        correctIndex: 1,
        explanation: 'Higher reflux increases separation per stage (fewer trays) at the cost of re-vaporizing and re-condensing much larger internal flows.',
      },
    ],
  },

  'top-chem-pumps': {
    notebookStyle: 'process_log',
    notebookTab: 'Chemical · Fluid Hydraulics & Heat Exchangers',
    estimatedReadMinutes: 17,
    highlightedDefinitions: [
      { term: 'NPSHa (Net Positive Suction Head Available)', definition: 'NPSHa = (P_suction - P_vapor)/(ρg) + Z_static - h_f,suction. Must exceed pump NPSHr by >= 1.0–1.5 m to prevent cavitation!', color: 'yellow' },
      { term: 'LMTD (Log Mean Temperature Difference)', definition: 'Q = U A F_t ΔT_lm. Counter-current flow maximizes ΔT_lm and avoids temperature cross penalties.', color: 'olive' },
    ],
    fundamentalsToAdvanced: [
      {
        heading: '1. Why Pumps Cavitate on Hot or Vacuum Vessels',
        body: 'As liquid enters the impeller eye, velocity jumps and static pressure drops. If pressure dips below liquid vapor pressure P_vap(T), vapor bubbles flash and implode violently on metal blades as pressure recovers—pitting impellers and destroying mechanical seals.',
      },
    ],
    mathematicalDerivations: [
      {
        title: 'NPSHa Calculation from Suction Vessel',
        steps: [
          'Start at vessel liquid surface pressure P_1 and elevation Z_1 above pump centerline.',
          'Subtract vapor pressure P_v(T) at pumping temperature.',
          'Subtract suction line friction + fitting losses h_f,s.',
          'NPSHa = (P_1 - P_v)/(ρ g) + Z_static - h_f,s.',
        ],
      },
    ],
    diagramSpec: {
      diagramType: 'chem_pump_npsh',
      title: 'Centrifugal Pump Suction Elevation (NPSHa) & Counter-Current Heat Exchanger Profile',
      caption: 'Left: Saturated reflux drum elevation above pump suction. Right: Counter-current ΔT_1 / ΔT_2 LMTD profile.',
      annotations: ['P_1 = P_v (Boiling Vessel!)', 'NPSHa = Z_s - h_f,s', 'NPSHa >= NPSHr + 1.5m', 'ΔT_lm = (ΔT1-ΔT2)/ln(ΔT1/ΔT2)'],
    },
    solvedNumerical: {
      title: 'Minimum Elevation of a Boiling Reflux Drum Above Pump Suction',
      given: 'Centrifugal pump pulls boiling water/condensate at 100°C (so vessel pressure P_1 == P_vap!). Suction piping friction loss h_f,s = 0.8 m, Pump NPSHr = 2.5 m, required safety margin = 1.2 m.',
      toFind: 'Minimum static liquid height Z_static required above pump impeller centerline.',
      formulaUsed: 'NPSHa = (P_1 - P_v)/(ρg) + Z_static - h_f,s >= NPSHr + margin',
      stepByStepSolution: [
        'Because the liquid in the reflux drum is at its boiling point, P_1 = P_v → pressure term (P_1 - P_v)/(ρg) = 0!',
        'Required NPSHa >= 2.5 + 1.2 = 3.7 m.',
        '0 + Z_static - 0.8 >= 3.7  =>  Z_static >= 4.5 m.',
      ],
      finalAnswer: 'Elevate the reflux drum at least 4.5 m above pump centerline (no pressure credit for boiling liquid!).',
      engineeringSanityCheck: 'This is why distillation reflux drums and deaerators sit high up on structural steel pipe-racks!',
    },
    industryExample: 'Process engineers oversize suction piping by 1–2 pipe sizes relative to discharge piping to slash h_f,s and protect NPSHa.',
    commonMistakes: ['Putting a control valve on the pump SUCTION line instead of discharge (causes immediate cavitation).'],
    advancedInsights: 'For 1-2 shell-and-tube heat exchangers, if correction factor F_t < 0.75, add shells in series to avoid temperature cross.',
    formulaSheet: [
      { label: 'NPSHa', expr: '(P_1 - P_v)/(ρg) + Z_s - h_f,s' },
      { label: 'LMTD', expr: '(ΔT_1 - ΔT_2) / ln(ΔT_1 / ΔT_2)' },
    ],
    interviewExplainer: 'In 60 seconds: "NPSHa measures how far suction head sits above the liquid’s vapor pressure minus suction friction. For a boiling vessel like a reflux drum, P_1 equals P_vap so only static elevation minus friction provides NPSHa—requiring elevated drums, wide suction lines, and >=1m margin over NPSHr."',
    quiz: [
      {
        id: 'q-pump-1',
        prompt: 'What happens to (P_1 - P_v)/(ρg) when pumping saturated boiling liquid out of a closed drum?',
        options: ['It becomes very large', 'It equals zero, leaving only static elevation minus suction friction', 'It equals 10.3 m', 'It doubles NPSHa'],
        correctIndex: 1,
        explanation: 'At the boiling point, vessel pressure P_1 equals vapor pressure P_v, canceling the pressure head term.',
      },
    ],
  },
};

// Dynamic Domain-Specific Handwritten Notes Synthesizer for any specialization/topic not hardcoded above
// Ensures Civil, Mechanical, Electrical, ECE, Aerospace, Chemical, and CS each get bespoke math, diagrams, numericals & quizzes!
export function getHandwrittenNotesForTopic({ roleProfile, topic }) {
  if (TOPIC_NOTES_BANK[topic.id]) {
    return {
      topicId: topic.id,
      topicTitle: topic.title,
      roleId: roleProfile.roleId,
      roleTitle: roleProfile.roleTitle,
      domainName: roleProfile.domainName,
      domainSlug: roleProfile.domainSlug,
      difficulty: topic.difficulty,
      ...TOPIC_NOTES_BANK[topic.id],
    };
  }

  const slug = roleProfile.domainSlug || 'cs-ai';
  const title = topic.title;

  const domainBlueprints = {
    'civil-engineering': {
      notebookStyle: 'ruled_lab',
      notebookTab: `Civil · ${roleProfile.roleTitle} Field & Design Pad`,
      diagramType: 'civil_bmd_sfd',
      diagramTitle: `${title} — Structural Load Path & Force Diagram`,
      diagramCaption: 'Domain schematic illustrating equilibrium reactions, internal force distribution, and code limit-state verification.',
      annotations: ['Load Path (DL+LL+WL/EL)', 'Shear / Bearing Check', 'Limit State Safety Factor', 'IS / Eurocode / ACI'],
      equations: [
        'Equilibrium: ΣF_x = 0,  ΣF_y = 0,  ΣM = 0',
        'Limit State Design: Design Action E_d = γ_f · E_k <= Design Resistance R_d = R_k / γ_m',
        'Serviceability: δ_actual <= δ_allowable (e.g., Span/250 or 0.004 h drift)',
      ],
      numerical: {
        title: `Code-Compliant Sizing Check for ${title}`,
        given: `Factored vertical action P_u = 1,450 kN, characteristic concrete strength f_ck = 25 MPa, soil safe bearing capacity SBC = 200 kN/m² (service factor 1.5).`,
        toFind: 'Minimum required bearing area and service check.',
        formulaUsed: 'P_service = P_u / 1.5;  A_req = (1.10 × P_service) / SBC (accounting 10% self-weight).',
        stepByStepSolution: [
          'Convert factored load to unfactored service load: P_service = 1,450 / 1.5 = 966.7 kN.',
          'Add 10% self-weight allowance: P_total = 1.10 × 966.7 = 1,063.3 kN.',
          'Required footprint area A_req = 1,063.3 / 200 = 5.32 m² → select 2.4 m × 2.4 m (5.76 m²).',
        ],
        finalAnswer: 'Provide 2.4 m × 2.4 m base (actual bearing pressure = 184.6 kPa < 200 kPa).',
        engineeringSanityCheck: 'Always verify soil pressure with unfactored service loads and structural strength (shear/moment) with factored loads!',
      },
    },
    'mechanical-engineering': {
      notebookStyle: 'engineering_grid',
      notebookTab: `Mechanical · ${roleProfile.roleTitle} Design Log`,
      diagramType: 'mech_stress_goodman',
      diagramTitle: `${title} — Free-Body Stress & Safety Margin Map`,
      diagramCaption: 'Principal stress transformation, tolerance boundaries, and safety factor check against material yield/endurance.',
      annotations: ['FBD Force & Moment Balance', 'σ_v <= S_y / n', 'GD&T Datum Frame', 'DFM Process Window'],
      equations: [
        'Von Mises Yield: σ_v = √(σ_x² - σ_x σ_y + σ_y² + 3τ_xy²) <= S_y / n',
        'Thermal / Fluid First Law: Q̇ - Ẇ = ṁ (Δh + ΔV²/2 + gΔz)',
        'Tolerance Stack: T_wc = Σ |t_i|,   T_rss = √(Σ t_i²)',
      ],
      numerical: {
        title: `Stress & Safety Factor Verification for ${title}`,
        given: 'Cantilever Al 6061-T6 bracket (S_y = 276 MPa), cross-section b = 20 mm, h = 40 mm, end load F = 1,800 N at L = 150 mm.',
        toFind: 'Maximum bending stress σ_max and static yield safety factor n.',
        formulaUsed: 'M = F · L;  I = b h³ / 12;  σ_max = M (h/2) / I',
        stepByStepSolution: [
          'Bending moment M = 1,800 N × 0.15 m = 270 N·m.',
          'Moment of inertia I = 0.020 × 0.040³ / 12 = 1.067 × 10^{-7} m^4.',
          'σ_max = (270 × 0.020) / (1.067 × 10^{-7}) = 50.63 MPa.',
          'Static factor of safety n = 276 / 50.63 = 5.45.',
        ],
        finalAnswer: 'σ_max = 50.6 MPa; Safety Factor n = 5.45 (verify fillet K_t if cyclic!).',
        engineeringSanityCheck: 'Double-check cantilever deflection δ = FL³/(3EI) in case stiffness governs over strength.',
      },
    },
    'electrical-engineering': {
      notebookStyle: 'ruled_lab',
      notebookTab: `Electrical · ${roleProfile.roleTitle} Analysis Pad`,
      diagramType: 'eee_phasor_fault',
      diagramTitle: `${title} — Phasor & Power System Signal Diagram`,
      diagramCaption: 'Phasor relationship, power triangle (P, Q, S), and closed-loop stability / protection boundary.',
      annotations: ['S = P + jQ (VA)', 'cos φ Power Factor', 'Z_pu Normalization', 'Fault & Stability Margin'],
      equations: [
        '3-Phase Apparent Power: S = √3 V_LL I_L = P + jQ',
        'Active Power: P = √3 V_LL I_L cos φ',
        'Transfer Function / Control: G_cl(s) = G(s) / (1 + G(s)H(s))',
      ],
      numerical: {
        title: `Power Factor & Line Current Sizing for ${title}`,
        given: '3-phase 415 V industrial motor load drawing P = 85 kW at 0.78 lagging power factor.',
        toFind: 'Line current I_L before compensation and capacitor kVAR needed to raise PF to 0.96 lagging.',
        formulaUsed: 'I_L = P / (√3 V_LL cos φ);  Q_c = P (tan φ_1 - tan φ_2)',
        stepByStepSolution: [
          'Current I_L = 85,000 / (√3 × 415 × 0.78) = 151.6 A.',
          'φ_1 = arccos(0.78) = 38.74° → tan φ_1 = 0.802.',
          'φ_2 = arccos(0.96) = 16.26° → tan φ_2 = 0.292.',
          'Q_c = 85 × (0.802 - 0.292) = 43.35 kVAR → specify 45 kVAR detuned capacitor bank.',
        ],
        finalAnswer: 'I_L = 151.6 A (drops to 123.2 A after adding 45 kVAR bank).',
        engineeringSanityCheck: 'Use 7% detuned reactors with capacitor banks when VFD harmonics exist to prevent resonance.',
      },
    },
    'ece': {
      notebookStyle: 'circuit_pad',
      notebookTab: `ECE · ${roleProfile.roleTitle} Circuit & Signal Pad`,
      diagramType: 'ece_sta_timing',
      diagramTitle: `${title} — Hardware Schematic & Timing/Signal Diagram`,
      diagramCaption: 'Signal flow, setup/hold or impedance matching boundary, and noise/timing margin verification.',
      annotations: ['Signal Integrity / Timing', 'Impedance / Gain Margin', 'Register / RTL Synchronization', 'Lab Scope Check'],
      equations: [
        'RC Delay / Rise Time: t_r ≈ 2.2 R C (10%–90%)',
        'Link / Noise Margin: SNR_dB = 10 log_10(P_signal / P_noise)',
        'Digital Timing: T_clk >= T_cq + T_comb + T_su - T_skew',
      ],
      numerical: {
        title: `Signal Integrity / Timing Budget Check for ${title}`,
        given: 'Driver output resistance R_s = 25 Ω driving a 40 pF CMOS input pin over a short trace.',
        toFind: '10%–90% rise time t_r and estimated 3 dB bandwidth f_3dB.',
        formulaUsed: 't_r = 2.2 R C;  f_3dB = 0.35 / t_r',
        stepByStepSolution: [
          'RC time constant τ = 25 × 40×10^{-12} = 1.0 ns.',
          'Rise time t_r = 2.2 × 1.0 ns = 2.2 ns.',
          'Effective bandwidth f_3dB ≈ 0.35 / 2.2 ns = 159 MHz.',
        ],
        finalAnswer: 't_r = 2.2 ns; f_3dB ≈ 159 MHz (trace length > λ/10 ≈ 10 cm requires transmission-line termination).',
        engineeringSanityCheck: 'Whenever trace delay > t_r / 4 (~0.55 ns ≈ 8 cm on FR4), treat the trace as a 50 Ω transmission line!',
      },
    },
    'aerospace-aviation': {
      notebookStyle: 'blueprint_slate',
      notebookTab: `Aerospace · ${roleProfile.roleTitle} Flight Sheet`,
      diagramType: 'aero_airfoil_polar',
      diagramTitle: `${title} — Flight Envelope & Aerodynamic Vector Diagram`,
      diagramCaption: 'Force balance (Lift, Weight, Thrust, Drag), stability margin, and Mach/Reynolds flight envelope.',
      annotations: ['L = ½ ρ V² S C_L', 'Static Margin = (X_np - X_cg)/MAC', 'V-n Structural Limit', 'CFD y+ <= 1'],
      equations: [
        'Dynamic Pressure: q_∞ = ½ ρ V²',
        'Flight Equilibrium: L = n W,   T = D + W sin γ',
        'Rocket Delta-V: ΔV = I_sp g_0 ln(m_0 / m_f)',
      ],
      numerical: {
        title: `Cruise Dynamic Pressure & Stall Speed Check for ${title}`,
        given: 'Aircraft mass m = 1,200 kg, Wing area S = 14 m², Sea-level ρ = 1.225 kg/m³, C_L,max = 1.65 (flaps down).',
        toFind: '1-g Stall speed V_stall in m/s and knots.',
        formulaUsed: 'V_stall = √( 2 W / (ρ S C_L,max) )',
        stepByStepSolution: [
          'Weight W = 1,200 × 9.81 = 11,772 N.',
          'V_stall = √( (2 × 11,772) / (1.225 × 14 × 1.65) ) = √(23,544 / 28.298) = √832.0 = 28.84 m/s.',
          'Convert to knots (1 m/s = 1.9438 kt): 28.84 × 1.9438 = 56.1 knots.',
        ],
        finalAnswer: 'V_stall = 28.8 m/s (56.1 knots IAS).',
        engineeringSanityCheck: 'Approach speed is typically 1.3 × V_stall = 73 knots to keep safe margin above stall in gusts.',
      },
    },
    'chemical-engineering': {
      notebookStyle: 'process_log',
      notebookTab: `Chemical · ${roleProfile.roleTitle} Process Log`,
      diagramType: 'chem_pfd_mccabe',
      diagramTitle: `${title} — Unit Operation Mass/Energy Balance Flowsheet`,
      diagramCaption: 'Stream inventory, thermodynamic phase equilibrium check, and process safety control boundaries.',
      annotations: ['In + Gen - Out - Cons = Acc', 'VLE / K-values', 'ΔT_lm Heat Duty', 'ISA-5.1 Control Loops'],
      equations: [
        'Steady Mass Balance: Σ ṁ_in = Σ ṁ_out',
        'Heat Duty: Q̇ = ṁ C_p ΔT = U A F_t ΔT_lm',
        'CSTR Design: V / F_A0 = X_A / (-r_A,exit)',
      ],
      numerical: {
        title: `Heat Exchanger Duty & Cooling Water Flow for ${title}`,
        given: 'Cool 12,000 kg/h organic solvent (C_p = 2.4 kJ/kg·K) from 110°C to 45°C using cooling water rising from 28°C to 38°C (C_p,w = 4.184 kJ/kg·K).',
        toFind: 'Heat duty Q̇ (kW) and required cooling water mass flow rate ṁ_w (kg/h).',
        formulaUsed: 'Q̇ = ṁ C_p ΔT;  ṁ_w = Q̇ / (C_p,w ΔT_w)',
        stepByStepSolution: [
          'Process flow ṁ = 12,000 / 3,600 = 3.333 kg/s.',
          'Heat duty Q̇ = 3.333 × 2.4 × (110 - 45) = 520.0 kW.',
          'Cooling water flow ṁ_w = 520.0 / (4.184 × (38 - 28)) = 12.43 kg/s = 44,742 kg/h.',
        ],
        finalAnswer: 'Q̇ = 520 kW; Cooling water required = 44,742 kg/h (≈ 44.7 m³/h).',
        engineeringSanityCheck: 'Verify ΔT_1 = 110 - 38 = 72°C and ΔT_2 = 45 - 28 = 17°C → no temperature cross; LMTD = 38.1°C.',
      },
    },
  };

  const b = domainBlueprints[slug] || {
    notebookStyle: 'engineering_grid',
    notebookTab: `Software & Systems · ${roleProfile.roleTitle} Notebook`,
    diagramType: 'cs_transformer_attention',
    diagramTitle: `${title} — Production System Architecture & Latency Flow`,
    diagramCaption: 'Client → API Gateway / Rate Limiter → Cache / Worker Queue → Indexed Persistence & Telemetry.',
    annotations: ['P99 Latency Budget', 'Idempotency & Retries', 'Index / Cache Hit Ratio', 'Failure Isolation'],
    equations: [
      'Little’s Law: L = λ · W (Concurrency = Arrival Rate × Mean Latency)',
      'Amdahl’s Law: S_max = 1 / ((1 - p) + p / s)',
      'Tail Availability (n dependencies): A_total = Π A_i',
    ],
    numerical: {
      title: `Throughput, Concurrency & Tail-Latency Budget for ${title}`,
      given: 'Service handles λ = 2,400 requests/sec at mean latency W = 35 ms. Cache hit rate = 90% (cache 2 ms, DB 45 ms).',
      toFind: 'Mean concurrent in-flight connections (Little’s Law) and DB query load.',
      formulaUsed: 'L = λ · W;  λ_db = (1 - hit_rate) · λ',
      stepByStepSolution: [
        'In-flight concurrency L = 2,400 × 0.035 = 84 concurrent requests (size connection pool + threads accordingly!).',
        'Weighted latency check: 0.90(2) + 0.10(45) = 6.3 ms core I/O (+ overhead).',
        'DB queries/sec = 0.10 × 2,400 = 240 QPS (cache cut DB load by 10x).',
      ],
      finalAnswer: '84 concurrent in-flight requests; 240 DB QPS.',
      engineeringSanityCheck: 'If cache crashes (hit rate → 0%), DB load jumps 10x to 2,400 QPS—use singleflight + circuit breaker!',
    },
  };

  return {
    topicId: topic.id,
    topicTitle: title,
    roleId: roleProfile.roleId,
    roleTitle: roleProfile.roleTitle,
    domainName: roleProfile.domainName,
    domainSlug: slug,
    difficulty: topic.difficulty || 'Intermediate',
    notebookStyle: b.notebookStyle,
    notebookTab: b.notebookTab,
    estimatedReadMinutes: Math.round((topic.estimatedMinutes || 50) * 0.35),
    highlightedDefinitions: [
      {
        term: `Core Principle: ${title}`,
        definition: `First-principles engineering model governing how ${roleProfile.roleTitle} teams design, verify, and troubleshoot ${title} in production.`,
        color: 'yellow',
      },
      {
        term: `Applicable Industry Standards`,
        definition: (roleProfile.industryStandards || []).slice(0, 3).join(' · ') || 'Industry Design & QA Standards',
        color: 'olive',
      },
    ],
    fundamentalsToAdvanced: [
      {
        heading: `1. First Principles & Physical/Architectural Intuition`,
        body: `In ${roleProfile.domainName}, ${title} cannot be treated as a black box. Senior ${roleProfile.roleTitle}s start from governing conservation/equilibrium/logic invariants, verify boundary assumptions, and compute order-of-magnitude estimates before running software tools.`,
      },
      {
        heading: `2. Industry Workflow & Boundary Cases`,
        body: `Under real operating envelopes—worst-case loads, corner PVT/temperature extremes, or peak burst conditions—secondary effects (nonlinearity, stability margins, tolerances, or failure propagation) dominate design choices.`,
      },
    ],
    mathematicalDerivations: [
      {
        title: `Governing Equations & Design Relations for ${title}`,
        steps: b.equations,
      },
    ],
    diagramSpec: {
      diagramType: b.diagramType,
      title: b.diagramTitle,
      caption: b.diagramCaption,
      annotations: b.annotations,
    },
    solvedNumerical: b.numerical,
    industryExample: `Hiring managers testing ${roleProfile.roleTitle} candidates expect you to explain how ${title} behaves under real ${roleProfile.industryStandards?.[0] || 'industry'} constraints and verify digital outputs manually.`,
    commonMistakes: [
      `Accepting simulation or tool outputs for ${title} without running an independent order-of-magnitude hand check.`,
      'Applying steady-state / nominal assumptions to worst-case transient or boundary conditions.',
      'Skipping prerequisite fundamentals and jumping directly to software button-clicking.',
    ],
    advancedInsights: `Combine manual sensitivity checks on the dominant parameters of ${title} with automated verification in ${roleProfile.tools?.[0]?.name || 'industry tools'} to prevent costly downstream redesigns.`,
    formulaSheet: b.equations.map((eq, idx) => ({
      label: `Relation ${idx + 1}`,
      expr: eq.includes(':') ? eq.split(':').slice(1).join(':').trim() : eq,
    })),
    interviewExplainer: `In 60 seconds: "For ${title}, I start with the governing invariant (${b.equations[0]}), check the limiting failure mode or boundary condition, perform a quick hand-calculation sanity check, and then validate the full system against ${roleProfile.industryStandards?.[0] || 'industry standards'}."`,
    quiz: [
      {
        id: `q-${topic.id}-1`,
        prompt: `What is the primary engineering reason a ${roleProfile.roleTitle} performs a manual hand check alongside software tools on ${title}?`,
        options: [
          'Because software cannot render 3D models',
          'To catch boundary-condition errors, wrong unit assumptions, and physically impossible outputs',
          'To avoid documenting assumptions',
          'To bypass industry standards',
        ],
        correctIndex: 1,
        explanation: 'Garbage-in-garbage-out in engineering software is caught immediately by independent first-principles hand checks.',
      },
      {
        id: `q-${topic.id}-2`,
        prompt: `Which standard/practice governs quality and verification for ${roleProfile.roleTitle}?`,
        options: [
          roleProfile.industryStandards?.[0] || 'Verified Engineering Standards',
          'Unverified heuristic guessing',
          'Ignoring safety factors at peak load',
          'Skipping unit consistency checks',
        ],
        correctIndex: 0,
        explanation: `${roleProfile.industryStandards?.[0] || 'Industry standards'} define safe load/safety margins and verification acceptance criteria.`,
      },
    ],
  };
}
