# Master Plan: Mathematical Modeling in the Real World (3-Hour Workshop)

> **Purpose of this Document:** This specification is a complete handoff for an AI coding/presentation agent (e.g., Antigravity) to generate:
> 1. **Presentation Slides** (2-hour technical talk).
> 2. **Three Standalone Interactive HTML/JS Playgrounds** (single-file, zero-dependency or CDN-only, mobile- and projector-friendly, deployable via GitHub Pages + QR codes).
> 3. **1-Page Printable Student Workshop Sheet** (for the 1-hour hands-on session).

---

## 1. Event Overview & Brochure Copy

* **Workshop Title:** Mathematical Modeling in the Real World: From Matrices & ODEs to Modern AI
* **Duration:** 3 Hours (2 Hours Interactive Talk + 1 Hour Hands-On Workshop)
* **Target Audience:** ~60 First-Year B.E. Students (Mixed branches: Mechanical, Civil, Electrical, ECE, CSE) at a Tier-3 Engineering College in India.
* **Setup Constraint:** Zero local Python/IDE setup. All interactive demonstrations and student exercises must run in standard mobile/laptop web browsers via standalone HTML/JS pages.

### Workshop Abstract (Brochure Copy)
Engineering mathematics often feels like abstract exam-sheet manipulation, yet it forms the backbone of real-world engineering simulation and modern Artificial Intelligence. This 3-hour interactive workshop introduces first-year students to mathematical modeling—the art of translating physical phenomena into equations computers can solve. During the two-hour technical talk, students will rethink linear algebra through real-world matrix operators (smoothing filters and convolution kernels) and coupled system assembly ($Ax = b$), build physical intuition for Ordinary Differential Equations (ODEs), and see how calculus and linear algebra form the foundation of modern Machine Learning. In the one-hour hands-on workshop, students will combine these concepts to solve real-world problems—including 1D heat conduction and dynamic systems like spring-mass mechanics and RLC circuits—using live browser-based simulations with zero coding setup required.

### Speaker Bio
Thivin Anandh is a Lead Analyst in HPC Systems Research & Development at KLA, where he builds high-performance computing infrastructure, runtime systems, and GPU-accelerated platforms for large-scale AI and scientific workloads. He holds a Ph.D. in Computational and Data Sciences from the Indian Institute of Science (IISc), Bangalore, specializing in Scientific Machine Learning (SciML), High Performance Computing (HPC), and Computational modeling. Previously, he graduated as the Gold Medalist (Overall Best Outgoing Student) in Mechanical Engineering from KEC. He has worked on  industry collaborations with Shell Research India and ITC Research India,Garrett Motion Research during his PhD. An active educator, he has served as a Teaching assistant for over Ten graduate courses at IISc and has organized and trained more than 600 Students and Professionals at major workshops and conferences on Computational Sciences & ML.
---

## 2. Audience Calibration & Pedagogical Rules

1. **Syllabus Alignment (Semester 1 B.E. Math):**
   * **What they ALREADY know:** Basic Class 12 matrix multiplication and $3 \times 3$ determinants/inverses; currently studying **Unit I** (Limits, Continuity, Derivatives, Maxima/Minima), **Unit II** (Partial Differentiation, Total Derivative, Jacobians, Taylor's Series, Lagrange Multipliers), **Unit III/IV** (Single & Multiple Integrals), and **Unit V** (Higher-order linear ODEs with constant coefficients, Method of undetermined coefficients, Variation of parameters, Simultaneous linear ODEs).
   * **What is NOT in their syllabus:** Eigenvalues/eigenvectors, vector spaces, numerical discretization (FDM/FEM), and GPU/ML architectures.
   * **Rule for Agent:** Do **NOT** include eigenvalues, eigenvectors, or $\det(A - \lambda I) = 0$ anywhere in the slides or apps. Frame Linear Algebra entirely around **Matrix Multiplication as an Operator ($y = Ax$)** and **Assembling/Solving Coupled Systems ($Ax = b$)**.
2. **Core Narrative Arc ("Forward vs. Inverse"):**
   * **Forward ($y = Ax$):** Known system rules ($A$) + known state ($x$) $\rightarrow$ compute outcome ($y$). Fast, parallelizable, powers signal processing, image convolution, and neural network inference.
   * **Inverse ($Ax = b$):** Known physical laws ($A$) + known boundary/forcing conditions ($b$) $\rightarrow$ solve for unknown coupled state ($x$). Powers structural analysis (FEA), fluid flow (CFD), circuit analysis, and heat transfer.
   * **Grand Unification:** Taylor Series (Unit II) discretizes ODEs/PDEs (Unit V) into sparse $Ax = b$ matrices, while Partial Derivatives (Unit II) + massive Matrix Multiplications ($WX$) train modern AI models on GPUs.
3. **Cross-Branch Relevance:** Every physical example must explicitly connect to multiple branches (e.g., Spring-Mass for Mech/Civil $\leftrightarrow$ RLC Circuit for EE/ECE $\leftrightarrow$ Matrix/GPU compute for CSE).

---

## 3. Master Run-of-Show (3 Hours)

| Time | Block | Duration | Focus & Key Takeaways | Interactive Asset |
| :--- | :--- | :--- | :--- | :--- |
| **0:00–0:15** | **1. The Hook: Why Modeling Matters** | 15 min | Speaker's personal story (passing undergrad math exams vs. realizing during PhD at IISc what math actually *does*). What is a mathematical model? Physical reality $\rightarrow$ Assumptions $\rightarrow$ Equations $\rightarrow$ Computer Solver. Showcase real-world CFD (airflow/particle tracking) & LLM scaling. | Slides only (with visual GIFs/diagrams) |
| **0:15–0:55** | **2. Linear Algebra: Operators & Coupled Systems** | 40 min | **Part A (15m) — Forward ($Ax$):** Rethinking matrix multiplication as a rule/filter machine. 1D smoothing filter $[0.25, 0.5, 0.25]$, derivative/edge stencil $[-1, 1]$, and 2D image convolution kernels (blur, sharpen, edge detection).<br>**Part B (25m) — Inverse ($Ax = b$):** Coupled physical networks (1D spring chain & resistor ladder). Why $x = A^{-1}b$ fails at real scale ($O(N^3)$ for $10^7$ nodes). **Sparsity** (local physics $\rightarrow$ banded matrices) and **Iterative Solving** (guess-and-relax intuition). | **Playground 1:** `la_operator_solver.html` |
| **0:55–1:30** | **3. ODEs: The Language of Change** | 35 min | Physics writes rules of change (derivatives), not final answers. What "solving an ODE" means (marching forward in time from initial conditions). **The Universal 2nd-Order ODE:** $m\ddot{x} + c\dot{x} + kx = F(t)$ (Mech/Civil) $\equiv L\ddot{q} + R\dot{q} + \frac{1}{C}q = V(t)$ (EE/ECE). Underdamped, critically damped, overdamped, and **Resonance**. | **Playground 2:** `ode_spring_rlc.html` |
| **1:30–2:00** | **4. The Grand Bridge: FDM $\rightarrow$ ML Systems** | 30 min | **Part A (15m) — Finite Difference Method:** Steady-state 1D Heated Rod ($\frac{d^2T}{dx^2} = 0$). Use Unit II Taylor Series to derive $T''(x_i) \approx \frac{T_{i-1} - 2T_i + T_{i+1}}{\Delta x^2} = 0$. Show how Dirichlet/Neumann **Boundary Conditions** close the system into a tridiagonal $Ax = b$.<br>**Part B (15m) — Modern ML Systems:** Neural network layer = $Y = \sigma(WX + b)$ (massive matrix multiplications). Training = minimizing loss using **Partial Derivatives** (Unit II gradients). Why GPUs/Tensor Cores exist to accelerate dense & sparse linear algebra. | **Playground 3:** `fdm_heated_rod.html` |
| **2:00–2:25** | **5. Workshop Part A: Build Your Own Solver** | 25 min | Pairs work with pen & paper + phones. Discretize a 5-node heated rod ($T_0 = 100^\circ\text{C}, T_4 = 0^\circ\text{C}$), write the $3 \times 3$ matrix $Ax = b$ by hand, solve it, verify on Playground 3, then test insulated boundary conditions and internal heat sources. | **Playground 3** (QR Code) + Worksheet |
| **2:25–2:50** | **6. Workshop Part B: Engineering Tuning Race** | 25 min | Pairs use phones to complete two design challenges: (1) Denosing a noisy sensor signal & detecting edges via convolution kernels; (2) Tuning suspension/RLC parameters to meet settling-time & overshoot specs, then intentionally triggering resonance. | **Playgrounds 1 & 2** (QR Code) + Worksheet |
| **2:50–3:00** | **7. Debrief & Career Roadmap** | 10 min | Map Semester 1 syllabus directly to careers in Simulation (CFD/FEA), Control/Electronics, and AI/ML Systems Engineering. Q&A. | Slides summary |

---

## 4. Slide Deck Blueprint (2-Hour Technical Talk)

*Target ~28–32 clean, visual-first slides (minimal walls of text; dark/high-contrast modern engineering theme suitable for a bright seminar hall).*

1. **Title Slide:** Workshop title, Dr. Thivin Anandh (KLA-Tencor / IISc PhD), QR code link to workshop hub.
2. **My Honest Confession:** Passing B.E. Math vs. realizing at IISc what matrices & ODEs actually mean.
3. **What is Mathematical Modeling?** Diagram: Physical World $\rightarrow$ Idealized Model $\rightarrow$ Equations $\rightarrow$ Discretization $\rightarrow$ Computer Simulation.
4. **Why Every Branch Needs This:** 4-quadrant visual (Mech/Civil: Stress & Fluid Flow; EE/ECE: Circuits & Signals; CSE: Graphics & AI).
5. **Section 1 Divider:** Linear Algebra — Beyond Row-Times-Column.
6. **Rethinking $y = Ax$ (The Forward Problem):** Matrix $A$ as a machine/operator transforming input vector $x$ into output vector $y$.
7. **Example 1A — 1D Signal Smoothing:** Noisy sensor data $x$ multiplied by tridiagonal $[0.25, 0.5, 0.25]$ matrix $\rightarrow$ clean signal $y$.
8. **Example 1B — 2D Convolution Kernels:** How every Instagram filter and CNN layer is just sliding a small matrix kernel (Blur, Sharpen, Sobel Edge Detector) over image pixels.
9. **Live Demo Trigger:** *Switch to Playground 1 (Forward Mode).*
10. **Flipping the Arrow: $Ax = b$ (The Inverse Problem):** When we know the laws ($A$) and forces/voltages ($b$), and want the unknown state ($x$).
11. **Coupled Systems in Physics:** Side-by-side diagram of a 4-mass spring chain (Mech/Civil) and a 4-node resistor ladder (EE/ECE) producing the exact same $[-1, 2, -1]$ matrix structure.
12. **The "$A^{-1}$ Lie" & Sparsity:** Why computing $A^{-1}$ for $N = 10^6$ unknowns crashes computers ($O(N^3)$), and how local physics creates 99.9% sparse matrices.
13. **Direct vs. Iterative Thinking:** Visual intuition of "guess and relax" (averaging neighbors repeatedly until equilibrium).
14. **Section 2 Divider:** Ordinary Differential Equations — The Language of Change.
15. **What is an ODE Really?** Nature doesn't hand you $x(t)$; it hands you rules linking position, velocity, and acceleration.
16. **What Does "Solving" Mean?** Initial Condition ($x(0), \dot{x}(0)$) + Derivative Rule $\rightarrow$ Stepping forward in time ($\Delta t$).
17. **One Equation, Two Worlds (Unit V Connection):** Side-by-side comparison of Spring-Mass-Damper ($m\ddot{x} + c\dot{x} + kx = F$) and Series RLC Circuit ($L\ddot{q} + R\dot{q} + \frac{1}{C}q = V$).
18. **Damping & Resonance:** Visual curves for underdamped, critically damped (car suspension/door closer), overdamped, and resonance (Tacoma Narrows / radio tuning).
19. **Live Demo Trigger:** *Switch to Playground 2 (Spring-Mass / RLC Simulator).*
20. **Section 3 Divider:** The Grand Bridge — Finite Differences & Modern AI.
21. **When Pen-and-Paper ODEs Fail:** Real geometries (turbine blades, circuits, buildings) have no closed-form textbook formula.
22. **Enter Taylor Series (Unit II Payoff!):** Deriving $f''(x) \approx \frac{f(x-\Delta x) - 2f(x) + f(x+\Delta x)}{\Delta x^2}$ on a single clean slide.
23. **1D Heated Rod Discretization:** Turning $\frac{d^2T}{dx^2} = 0$ on 5 nodes into $T_{i-1} - 2T_i + T_{i+1} = 0$.
24. **Why Boundary Conditions Matter:** Showing how fixing end temperatures ($T_0 = 100^\circ\text{C}, T_4 = 0^\circ\text{C}$) vs. insulating an end changes the matrix rows and physical solution.
25. **Live Demo Trigger:** *Switch to Playground 3 (1D Heated Rod Solver).*
26. **The Punchline: How Modern ML Works:** Neural Network = stacked matrix multiplications $Y = \sigma(WX + b)$ + bias.
27. **Training AI = Calculus (Unit II) + Linear Algebra:** Loss function $L(W)$, computing Partial Derivatives $\frac{\partial L}{\partial W}$ (backpropagation), and gradient descent ($W_{\text{new}} = W_{\text{old}} - \eta \nabla L$).
28. **Why GPUs & ML Systems Matter:** Connecting the $3 \times 3$ matrix they just saw to H100/GPU Tensor Cores executing trillions of matrix multiplies per second.
29. **Hands-On Workshop Instructions & QR Codes:** Clear rules for Part A (25 min) and Part B (25 min).
30. **Summary & Roadmap:** Semester 1 Syllabus $\rightarrow$ B.E. Core $\rightarrow$ Simulation & AI Careers.

---

## 5. Specifications for the 3 Interactive HTML/JS Playgrounds

**Global Technical Requirements for Agent:**
* Each playground must be a **single self-contained `.html` file** (inline CSS and JS; optional lightweight CDN like Chart.js/KaTeX if needed, or pure HTML5 Canvas/SVG for zero-latency offline reliability).
* **Responsive Design:** Must look crisp on a 16:9 projector screen (large fonts, high contrast) AND fit cleanly on a 375px-wide smartphone screen in portrait mode without horizontal scrolling.
* Include a top navigation bar linking all 3 playgrounds + a `index.html` landing hub page for the QR code.

### Playground 1: `la_operator_solver.html` ("Matrices: Forward Operators & Sparse Systems")
* **Tab 1 — 1D Signal Filter ($y = Ax$):**
  * Displays a noisy 1D wave (16 points) + a "Clean Signal" toggle and "Add Noise" button.
  * Dropdown/buttons to select Matrix $A$: **Identity** ($[0,1,0]$), **Smoothing Filter** ($[0.25, 0.5, 0.25]$), **Derivative / Edge Detector** ($[-1, 1, 0]$), and **Curvature / Laplacian** ($[1, -2, 1]$), plus an **"Apply Matrix Again ($A^2 x$)"** button.
  * Shows the live $16 \times 16$ matrix $A$ on the side; hovering over any output point $y_i$ highlights row $i$ of $A$ and the corresponding input stencil in $x$.
* **Tab 2 — 2D Image Convolution Kernel:**
  * Displays a crisp $16 \times 16$ pixel-art grid (e.g., a simple house, smiley face, or geometric shape) alongside an editable $3 \times 3$ kernel matrix.
  * Presets: **Box Blur**, **Gaussian Blur**, **Sharpen**, **Horizontal Edge**, **Vertical Edge**, plus editable number inputs in the $3 \times 3$ grid so students can invent their own filter during the workshop.
  * Hovering over an output pixel highlights the $3 \times 3$ neighborhood on the input image and shows the dot-product calculation live.
* **Tab 3 — Coupled System Assembly ($Ax = b$):**
  * Interactive 1D chain of $N$ nodes (slider $N = 4$ to $25$, default $N = 6$) with a toggle between **Spring Chain** (nodes + springs) and **Resistor Ladder** (nodes + resistors).
  * Shows the assembled $N \times N$ stiffness/conductance matrix $A$ color-coded by value ($+2$ in blue, $-1$ in coral, $0$ in dark gray) + live **Sparsity %** readout so students visually see banded sparsity grow as $N \rightarrow 25$.

### Playground 2: `ode_spring_rlc.html` ("ODE Lab: Spring-Mass & RLC Twin Simulator")
* **Domain Toggle:** Switch seamlessly between **Mechanical Mode** (Mass $m$, Damper $c$, Spring $k$, External Force $F_0 \cos(\omega t)$) and **Electrical Mode** (Inductor $L$, Resistor $R$, Capacitor $1/C$, AC Voltage $V_0 \cos(\omega t)$), dynamically updating labels and units while solving the exact same ODE.
* **Split Visual Canvas:**
  * **Left/Top:** Real-time animated physical schematic (an oscillating block on a spring with damper dashpot, OR an animated RLC circuit loop showing current flow and capacitor charge).
  * **Right/Bottom:** Live scrolling time-series plot of displacement $x(t)$ (or charge/current) with markers for **Settling Time** and **Max Overshoot %**.
* **Controls & Presets:**
  * Sliders for $m/L$, $c/R$, $k/(1/C)$, Driving Amplitude, and Driving Frequency $\omega$ (displaying natural frequency $\omega_n = \sqrt{k/m}$ right next to $\omega$).
  * One-click presets: **Underdamped**, **Critically Damped**, **Overdamped**, and **Resonance** ($\omega = \omega_n, c \approx 0$).

### Playground 3: `fdm_heated_rod.html` ("1D Heated Rod: Finite Difference Solver")
* **Interactive Rod Visualization:**
  * Horizontal metal bar divided into $N$ discrete nodes (slider $N = 5$ to $21$, default $N = 5$ for the pen-and-paper workshop challenge).
  * Each node displays its temperature $T_i$, color-coded on a smooth thermal gradient (deep blue $0^\circ\text{C} \rightarrow$ yellow $\rightarrow$ bright red $100^\circ\text{C}$), paired with a live temperature-vs-position $T(x)$ line plot underneath.
* **Boundary Condition & Heat Source Controls:**
  * **Left End ($x = 0$):** Toggle between **Fixed Temp (Dirichlet)** (slider $0^\circ\text{C}$ to $100^\circ\text{C}$, default $100^\circ\text{C}$) and **Insulated (Neumann, $\frac{dT}{dx}=0$)**.
  * **Right End ($x = L$):** Toggle between **Fixed Temp (Dirichlet)** (default $0^\circ\text{C}$) and **Insulated (Neumann, $\frac{dT}{dx}=0$)**.
  * **Internal Heat Source ($q$):** Slider to add uniform internal heating ($-\frac{d^2T}{dx^2} = q$), curving the steady-state profile from linear to parabolic.
* **Live Matrix & Iterative Solver Panel:**
  * Displays the exact assembled linear system $A \mathbf{T} = \mathbf{b}$ for the interior nodes (for $N=5$, shows the exact $3 \times 3$ matrix).
  * Two solve modes: **"Solve Directly ($A^{-1}b$)"** and **"Step Iterative Relaxation (1 Iteration)"** + **"Auto-Relax"** so students can watch heat diffuse node-by-node from an initial guess of $0^\circ\text{C}$ to steady state.

---

## 6. Hands-On Workshop Worksheet (1-Hour Student Activity)

*To be formatted as a clean 1-page printable PDF/HTML handout for 30 pairs of students.*

### Challenge 1: Build Your Own Heat Solver (25 Minutes)
**Scenario:** A 1-meter metal rod is divided into **5 equally spaced nodes** ($x_0, x_1, x_2, x_3, x_4$, with $\Delta x = 0.25\text{ m}$). The left end is held in boiling water at **$T_0 = 100^\circ\text{C}$**, and the right end is held in ice at **$T_4 = 0^\circ\text{C}$**. There is no internal heat source.
1. **Write the Stencil Equations:** Using the finite-difference steady-state equation $T_{i-1} - 2T_i + T_{i+1} = 0$ for the three interior nodes ($i = 1, 2, 3$), write down the 3 linear equations in terms of $T_1, T_2, T_3$.
2. **Assemble the Matrix ($A\mathbf{T} = \mathbf{b}$):** Move known boundary values ($T_0, T_4$) to the right-hand side and write out the $3 \times 3$ matrix $A$ and vector $\mathbf{b}$.
3. **Solve & Verify:** Solve for $T_1, T_2, T_3$ by hand. Open **Playground 3** ($N = 5$), verify your answer, and click **"Step Iterative Relaxation"** from a cold start to see how a computer converges to your exact numbers.
4. **Boundary Condition Experiment:** Change the right boundary ($T_4$) in Playground 3 from *Fixed* to *Insulated*. What happens to the final temperature across the entire rod, and why does that make physical sense?

### Challenge 2: Engineering Design & Tuning Race (25 Minutes)
1. **Signal & Edge Lab (Playground 1):**
   * In Tab 1, add noise to the signal and apply the **Smoothing Filter** three times in a row. What happens to the noise? What happens to the height of the main signal peak?
   * In Tab 2, create a custom $3 \times 3$ kernel that highlights **only** sharp transitions (edges) and turns flat regions black. Write down your 9 numbers.
2. **Suspension / RLC Filter Tuning (Playground 2):**
   * Switch to **Mechanical Mode** (or **RLC Mode** for EE/ECE). Set $m = 1.0$, $k = 16.0$ (so $\omega_n = 4.0\text{ rad/s}$), and driving force $F_0 = 0$. Find the exact damping value $c$ that gives **Critical Damping** (fastest return to zero with **0% overshoot**).
   * **Destructive Resonance Test:** Set damping $c = 0.2$, turn on external forcing ($F_0 = 2.0$), and sweep the driving frequency $\omega$ until you hit $\omega = \omega_n = 4.0$. Observe the amplitude growth—and explain in one sentence why engineers must keep bridge/building/circuit natural frequencies away from operating frequencies.