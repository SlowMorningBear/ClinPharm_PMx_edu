# Optional third check for all 19 compartment models. Run via check_course_nonmem.py.
# We share the PK block's individual values. Events, derivatives, solver and
# initialization are separate. Only active states are compared, never padded zeros.
suppressPackageStartupMessages(library(mrgsolve))
options(warn=2)
mod <- mcode("teaching", '
$PARAM
lesson=0, bio=1, lag=0, CL=0, Q=0, V=1, V1=1, V2=1, V3=1, KA=0
CL_ADC=0, V1_ADC=1, V2_ADC=1, Q_ADC=0, KDEC=0, CL_PAY=0, V_PAY=1
CL0=0, IMAX=0, T50=1, HILL=1, KG=0, KD=0, LAM=1, Y0=0
VM0=0, KSS=1, K12=0, K21=0, K13=0, K30=0, IC50=1, BETA=1
CIRC0=1, MTT=1, GAM=0, SLOPE=0, EMAX=0, EC50=1, H0=0
M0=1, ALPHA=0, R0=0, KINT=0, KDEG=0
$CMT X1 X2 X3 X4 X5 X6
$MAIN
F_X1 = bio;
ALAG_X1 = lag;
if (lesson==25) X1_0 = Y0;
if (lesson==43) X4_0 = X5_0 = 100;
if (lesson==56) X2_0 = X3_0 = X4_0 = X5_0 = X6_0 = CIRC0;
if (lesson==88) X3_0 = R0;

$ODE
dxdt_X1 = dxdt_X2 = dxdt_X3 = dxdt_X4 = dxdt_X5 = dxdt_X6 = 0;
if (lesson==11 || lesson==17 || lesson==21 || lesson==49 || lesson==59) {
  dxdt_X1 = -KA*X1;
  dxdt_X2 = KA*X1 - (CL/V)*X2;
  if (lesson==59) dxdt_X3 = H0*(1-EMAX*X2/(EC50*V+X2));
} else if (lesson==66) {
  dxdt_X1 = -CL*X1/V;
} else if (lesson==61 || lesson==109) {
  dxdt_X1 = -KA*X1;
  dxdt_X3 = Q*(X2/V2-X3/V3);
  dxdt_X2 = -dxdt_X1 - dxdt_X3 - CL*X2/V2;
} else if (lesson==19 || lesson==39 || lesson==5 || lesson==50 || lesson==28) {
  double clt = CL;
  if (lesson==5 || lesson==50)
    clt = CL0*exp(IMAX*pow(SOLVERTIME,HILL)/(pow(SOLVERTIME,HILL)+pow(T50,HILL)));
  if (lesson==28) clt += VM0*exp(-KDEC*SOLVERTIME)/(KSS+X1/V1);
  dxdt_X2 = Q*(X1/V1-X2/V2);
  dxdt_X1 = -dxdt_X2-clt*X1/V1;
} else if (lesson==3) {
  dxdt_X2 = Q_ADC*(X1/V1_ADC-X2/V2_ADC);
  dxdt_X1 = -dxdt_X2-(CL_ADC/V1_ADC+KDEC)*X1;
  dxdt_X3 = 8*493.5/150000*(KDEC+0.35*CL_ADC/V1_ADC)*X1 - CL_PAY*X3/V_PAY;
} else if (lesson==25) {
  dxdt_X1 = X1*(KG-KD*exp(-LAM*SOLVERTIME));
} else if (lesson==43) {
  dxdt_X2 = K12*X1-K21*X2;
  dxdt_X1 = -dxdt_X2-K13*X1;
  dxdt_X3 = K13*X1-K30*X3;
  dxdt_X4 = 0.06*(100*(1-IMAX*X2/(IC50*1.4+X2))-X4);
  dxdt_X5 = 0.025*(100*pow(X4/100,BETA)-X5);
} else if (lesson==56) {
  double ktr = 4/MTT;
  double proliferating = fmax(0.05,1-SLOPE*X1/V)*pow(CIRC0/fmax(X6,1e-10),GAM);
  dxdt_X1 = -CL*X1/V;
  dxdt_X2 = ktr*X2*(proliferating-1);
  dxdt_X3 = ktr*(X2-X3);
  dxdt_X4 = ktr*(X3-X4);
  dxdt_X5 = ktr*(X4-X5);
  dxdt_X6 = ktr*(X5-X6);
} else if (lesson==63) {
  double marker = M0*exp(KG*SOLVERTIME+KD*expm1(-LAM*SOLVERTIME)/LAM);
  dxdt_X1 = H0*exp(ALPHA*fmin(120,marker));
} else if (lesson==88) {
  double total = X1/V1;
  double sum = total+X3+KSS;
  double bound = 2*total*X3/(sum+sqrt(sum*sum-4*total*X3));
  double unbound = total-bound;
  dxdt_X2 = Q*(unbound-X2/V2);
  dxdt_X1 = -dxdt_X2-CL*unbound-KINT*bound*V1;
  dxdt_X3 = KDEG*(R0-X3+bound)-KINT*bound;
}
')
pk <- read.csv("params.csv")
doses <- if (file.exists("doses.csv")) read.csv("doses.csv") else data.frame(id=integer())
targets <- read.csv("targets.csv")
count <- 0L
worst <- 0
for (i in unique(targets$id)) {
  ref <- subset(targets, id==i)
  p <- subset(pk, id==i)
  p$name[p$name=="F1"] <- "bio"
  p$name[p$name=="ALAG1"] <- "lag"
  values <- setNames(p$value, p$name)
  values <- values[intersect(names(values), names(param(mod)))]
  model <- param(mod, as.list(values), lesson=as.numeric(sub("C","",ref$case[1])))
  d <- subset(doses, id==i)
  records <- data.frame(time=ref$time, amt=0, rate=0, evid=0)
  if (nrow(d)) records <- rbind(data.frame(time=d$time, amt=d$amt, rate=d$rate, evid=1), records)
  if (min(records$time)>0) records <- rbind(data.frame(time=0, amt=0, rate=0, evid=2), records)
  records <- records[order(records$time, -records$evid), ]
  records$ID <- records$cmt <- 1
  # recsort=3 includes a lagged dose before a coincident sample, e.g. C61 at 0.8 h.
  sim <- as.data.frame(mrgsim(model, data=records, recsort=3, obsonly=TRUE, atol=1e-12, rtol=1e-10, maxsteps=50000))
  stopifnot(nrow(sim)==nrow(ref), all(sim$time==ref$time), ref$size[1] <= 6)
  fields <- paste0("X", seq_len(ref$size[1]))
  scaled <- abs(sim[fields]-ref[fields])/(1+abs(ref[fields]))
  if (any(!is.finite(as.matrix(scaled))) || max(scaled)>1e-7) {
    print(cbind(sim, expected=ref[fields]))
    stop(ref$case[1], " ", ref$scenario[1], " scaled error ", max(scaled))
  }
  count <- count + prod(dim(scaled))
  worst <- max(worst, max(scaled))
}
cat(sprintf("mrgsolve %s: %d lessons, %d scenarios, %d state values, max scaled error %.4g\n",
            packageVersion("mrgsolve"), length(unique(targets$case)), length(unique(targets$id)), count, worst))
