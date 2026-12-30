$PROBLEM Longitudinal Disease Progression: Disease Modification (Slope) vs Symptomatic Offset
; Synthetic teaching example. Starting values differ from the generating parameters.
$INPUT ID TIME DV TRT TSW PETCL
$DATA C58_synthetic.csv IGNORE=@
; TRT=0 placebo, TRT=1 early-start active, TRT=2 delayed-start (switches at TSW)
; PETCL = fixed individual amyloid PET clearance fraction (0-1)
; TIME and TSW in months from baseline, both nonnegative

$PRED
  S0 = THETA(1) * EXP(ETA(1))
  ALPHA = THETA(2) * EXP(ETA(2))
  FDM    = THETA(3)                 ; Fractional slope slowing (Disease Modification, ~0.30)
  ESYMP  = THETA(4)                 ; Symptomatic offset (points)
  KON    = THETA(5)                 ; Symptomatic onset rate (/month)

  ; Months on treatment, PET-weighted months, and symptomatic improvement (points)
  TON = 0
  IF (TRT.EQ.1) TON = TIME
  IF (TRT.EQ.2.AND.TIME.GT.TSW) TON = TIME - TSW
  TEFF = TON * PETCL
  SYMP = ESYMP * (1 - EXP(-KON * TON))

  ; Trajectory = Baseline + Natural Slope*TIME - SlopeSlowing*TEFF - SymptomaticOffset
  IPRED = S0 + ALPHA * TIME - ALPHA * FDM * TEFF - SYMP
  Y     = IPRED + EPS(1)

$THETA
; Initial values for optimization. See the C58 review for the synthetic truth.
  (0.5, 3.0, 10)   ; 1 S0
  (0.01, 0.10, 1)  ; 2 ALPHA (points/mo)
  (0, 0.15, 0.95)  ; 3 FDM (null at lower bound)
  (-2, 0.20, 5)    ; 4 ESYMP
  0.5 FIX          ; 5 KON (/month), fixed across estimators

$OMEGA
  0.10  ; IIV_S0
  0.20  ; IIV_ALPHA

$SIGMA
  0.40  ; Additive residual variance (points squared)

$ESTIMATION METHOD=1 MAXEVAL=9999 PRINT=5
$COV PRINT=E
$TABLE ID TIME DV TRT IPRED CWRES NOAPPEND NOPRINT ONEHEADER FILE=C58_foce.tab
