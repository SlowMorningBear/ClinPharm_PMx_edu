# Rscript --vanilla scripts/nonmem/check_c109.R DATA_DIR OUT_DIR [all|fixed|fit|alternate|refine|polish] [history]
# Tested with nlmixr2est 7.2.1 and rxode2 5.1.8. Requires a C toolchain.
suppressPackageStartupMessages(library(nlmixr2est))
options(rxode2.cores=1L)
args <- commandArgs(trailingOnly=TRUE)
stopifnot(length(args) %in% 2:4, length(args)<4L || args[4]=="history")
history_requested <- length(args)==4L
mode <- if (length(args)>=3L) args[3] else "all"
stopifnot(mode %in% c("all","fixed","fit","alternate","refine","polish"))
out <- args[2]
dir.create(out, recursive=TRUE, showWarnings=FALSE)
save_csv <- function(x, label) {
  write.csv(x, file.path(out, paste0("R_C109_",label,".csv")), row.names=FALSE)
}
cat(sprintf("nlmixr2est %s, rxode2 %s\n",packageVersion("nlmixr2est"),packageVersion("rxode2")))
raw <- read.csv(file.path(args[1],"c109_data.csv"))
visits <- c(0,.125,.25,.5,1,2,4,8,12,24,48,72,120,168)
ii <- raw$EVID==0
stopifnot(identical(names(raw), c("ID","TIME","AMT","DV","MDV","EVID","WT","AGE","SEX")),
          all(is.finite(as.matrix(raw))), nrow(raw)==4200L,
          all(raw$ID==rep(1:300,each=14)), all(raw$TIME==rep(visits,300)),
          all(raw$MDV==raw$EVID), all(raw$EVID==(raw$TIME==0)),
          all(raw$AMT[ii]==0), all(raw$AMT[!ii] %in% c(5,50)),
          all(raw$WT>0), all(raw$AGE>0), all(raw$SEX %in% 0:1),
          nrow(unique(raw[c("ID","AGE","WT","SEX")]))==300,
          all(table(raw$AMT[!ii])==150))
# linCmt receives micrograms. Its central concentration in micrograms/L is
# numerically equal to ng/mL, matching S2 = V2/1000 with mg in the course.
d <- raw
d$AMT <- d$AMT*1000
d$CMT <- ifelse(d$EVID==1,1L,2L)
obs <- raw[ii,]
dose <- raw$AMT[!ii][obs$ID]

# Independent closed form for a single oral dose. Avoid cancellation
# between the absorption and disposition exponentials, including equal rates.
closed_form <- function(p, eta) {
  z <- as.matrix(eta)[obs$ID,,drop=FALSE]
  wt <- obs$WT/70
  cl <- p[1]*wt^.75 * (obs$AGE/45)^p[6] * (1+p[7]*obs$SEX) * exp(z[,1])
  vc <- p[2]*wt*exp(z[,2])
  q <- p[3]*wt^.75
  vp <- p[4]*wt*exp(z[,3])
  ka <- p[5]*exp(z[,4])
  ke <- cl/vc
  k32 <- q/vp
  total <- ke + q/vc + k32
  alpha <- (total+sqrt(total^2-4*ke*k32))/2
  beta <- ke*k32/alpha
  conv <- function(k) {
    gap <- abs(ka-k)
    dt <- obs$TIME
    exp(-pmin(ka,k)*dt) * ifelse(gap==0, dt, -expm1(-gap*dt)/gap)
  }
  cp <- dose*ka/((vc/1000)*(alpha-beta)) *
        ((alpha-k32)*conv(alpha)+(k32-beta)*conv(beta))
  data.frame(IPRED=cp, W=sqrt((p[8]*cp)^2+p[9]^2))
}

check_fixed <- function() {
  # This is the only step with access to the simulated ETAs.
  truth <- read.csv(file.path(args[1],"c109_truth.csv"))
  stopifnot(all(truth$ID==1:300), nrow(truth)==300,
            identical(names(truth), c("ID",paste0("ETA",1:4))))
  model <- rxode2::rxode2({
    cl <- exp(lcl + ECL) * (WT/70)^.75 * (AGE/45)^(agecl-1) * (1+(sexcl-1)*SEX)
    v <- exp(lvc + EVC) * (WT/70)
    q <- exp(lq) * (WT/70)^.75
    vp <- exp(lvp + EVP) * (WT/70)
    ka <- exp(lka - 1 + EKA)
    cp <- linCmt()
    sdobs <- sqrt((cp * pr)^2 + ad^2)
  })
  p <- c(8.5,65,4.2,90,1.4,-.18,-.02,.14,.5)
  params <- c(lcl=log(p[1]),lvc=log(p[2]),lq=log(p[3]),lvp=log(p[4]),
              lka=1+log(p[5]),agecl=1+p[6],sexcl=1+p[7],pr=p[8],ad=p[9])
  check <- function(label, eta) {
    ev <- d
    ev[c("ECL","EVC","EVP","EKA")] <- eta[ev$ID,]
    sim <- rxode2::rxSolve(model,params=params,events=ev,cores=1,
                          returnType="data.frame",addDosing=FALSE)
    ref <- closed_form(p, eta)
    diff_cp <- max(abs(sim$cp-ref$IPRED))
    diff_sd <- max(abs(sim$sdobs-ref$W))
    stopifnot(nrow(sim)==3900, all(sim$id==obs$ID), all(sim$time==obs$TIME),
              diff_cp<1e-7, diff_sd<1e-7)
    if (label=="simulated" && mode=="fixed") {
      save_csv(data.frame(ID=obs$ID, TIME=obs$TIME, IPRED=sim$cp), "fixed_reference")
    }
    data.frame(eta=label, observations=nrow(sim), max_abs_ipred=diff_cp, max_abs_w=diff_sd)
  }
  result <- rbind(check("zero",0*truth[,-1]), check("simulated",truth[,-1]))
  print(result)
  save_csv(result, "fixed")
}
if (mode %in% c("all","fixed")) check_fixed()

# Work in log coordinates for positive structural parameters. The estimator
# nudges exact zero starts. Shifting log(KA), AGE and SEX up by one and
# undoing it in the model keeps the requested physical starts unchanged.
make_model <- function(alt, start=NULL) {
  initial <- if (!is.null(start)) {
    stopifnot(identical(start$parameter, c("CL","V2","Q","V3","KA","AGE","SEX","PROP",
                                          "ADD","OMEGA_CL","OMEGA_V2","OMEGA_V3","OMEGA_KA")),
              all(is.finite(start$estimate)), all(start$estimate[-(6:7)]>0),
              abs(start$estimate[6])<=1, abs(start$estimate[7])<=.5, start$estimate[9]>=.0001)
    p <- start$estimate
    p[6:7] <- 1+p[6:7]
    names(p) <- c("CL","V2","Q","V3","KA","AGE1","SEX1","PROP","ADD","OM1","OM2","OM3","OM4")
    as.list(p)
  } else if (alt) {
    list(CL=10,V2=75,Q=3,V3=105,KA=2,AGE1=1.1,SEX1=.9,PROP=.11,ADD=.35,
         OM1=.06,OM2=.07,OM3=.09,OM4=.25)
  } else {
    list(CL=7,V2=55,Q=5,V3=75,KA=1,AGE1=1,SEX1=1,PROP=.18,ADD=.8,
         OM1=.12,OM2=.14,OM3=.16,OM4=.16)
  }
  eval(substitute(function() {
    ini({
      lcl <- log(CL)
      lvc <- log(V2)
      lq <- log(Q)
      lvp <- log(V3)
      lka <- 1+log(KA)
      agecl <- c(0,AGE1,2)
      sexcl <- c(.5,SEX1,1.5)
      prop.sd <- PROP
      add.sd <- c(.0001,ADD)
      eta.cl ~ OM1
      eta.vc ~ OM2
      eta.vp ~ OM3
      eta.ka ~ OM4
    })
    model({
      cl <- exp(lcl + eta.cl) * (WT/70)^.75 * (AGE/45)^(agecl-1) * (1 + (sexcl-1)*SEX)
      v <- exp(lvc + eta.vc) * (WT/70)
      q <- exp(lq) * (WT/70)^.75
      vp <- exp(lvp + eta.vp) * (WT/70)
      ka <- exp(lka - 1 + eta.ka)
      cp <- linCmt()
      cp ~ prop(prop.sd) + add(add.sd)
    })
  }, initial))
}
parameters <- function(fit) {
  t <- fit$theta[c("lcl","lvc","lq","lvp","lka","agecl","sexcl","prop.sd","add.sd")]
  order <- c("eta.cl","eta.vc","eta.vp","eta.ka")
  omega <- fit$omega[order,order]
  stopifnot(length(fit$theta)==9, nrow(fit$omega)==4, all(is.finite(t)),
            all(diag(omega)>0), all(omega[upper.tri(omega)]==0))
  data.frame(parameter=c("CL","V2","Q","V3","KA","AGE","SEX","PROP","ADD",
                         "OMEGA_CL","OMEGA_V2","OMEGA_V3","OMEGA_KA"),
             estimate=unname(c(exp(t[1:4]), exp(t[5]-1), t[6:7]-1, t[8:9], diag(omega))))
}

check_fit <- function(fit, label, inner) {
  coeff <- parameters(fit)
  p <- coeff$estimate
  tab <- as.data.frame(fit)
  eta <- fit$eta
  stopifnot(fit$control$interaction==1, fit$control$addProp=="combined2",
            nrow(tab)==3900, nrow(eta)==300, all(as.character(eta$ID)==as.character(1:300)),
            all(as.character(tab$ID)==as.character(obs$ID)), all(tab$TIME==obs$TIME),
            all(tab$DV==obs$DV), all(tab$dosenum==1), sum(tab$DV<0)==163L,
            all(p[1:5]>0), abs(p[6])<=1, abs(p[7])<=.5, p[8]>0, p[9]>=.0001)
  effects <- eta[c("eta.cl","eta.vc","eta.vp","eta.ka")]
  pred <- closed_form(p, 0*effects)
  ind <- closed_form(p, effects)
  hist <- fit$parHist
  result <- data.frame(
    method="focei", inner=inner, doses=sum(!ii), observations=nrow(tab),
    negative_dv=sum(tab$DV<0), iterations=max(hist$iter),
    initial_objf=hist$objf[1], lowest_objf=min(hist$objf), reported_objf=fit$objf,
    gap=fit$objf-min(hist$objf),
    max_abs_pred=max(abs(tab$PRED-pred$IPRED)),
    max_abs_ipred=max(abs(tab$IPRED-ind$IPRED)),
    max_abs_iwres=max(abs(tab$IWRES-(tab$DV-ind$IPRED)/ind$W)),
    iwres_mean=mean(tab$IWRES), iwres_sd=sd(tab$IWRES),
    message=paste(fit$message,collapse=" | "), run_info=paste(fit$runInfo,collapse=" | "))
  print(result, digits=12)
  print(coeff)
  save_csv(coeff,label)
  save_csv(result,paste0(label,"_diag"))
  # Keep run_info even when the optimizer reports a normal exit.
  stopifnot(result$iterations>1, result$reported_objf<result$initial_objf,
            grepl("Normal exit",result$message), abs(result$gap)<.01,
            result$max_abs_pred<1e-6, result$max_abs_ipred<1e-6,
            result$max_abs_iwres<1e-6)
  p
}

outer_history <- function(fit, label) {
  h <- fit$parHist
  opt <- fit$env$optReturn
  last <- nrow(h)
  best <- tail(which(h$objf==min(h$objf)),1)
  x <- as.matrix(h[,-(1:2)])
  same <- which(apply(x,1,function(z) all(z==x[last,])))
  # Diagonal Omega, square-root transform of the inverse Cholesky diagonal.
  stopifnot(fit$control$diagXform=="sqrt", ncol(x)==13L,
            identical(colnames(x),c(names(fit$theta),paste0("o",1:4))))
  final <- c(fit$theta,diag(fit$omega)^(-.25))
  distance <- apply(x,1,function(z) max(abs(z-final)))
  before <- if (label=="polish") last-1L else last
  data.frame(run=label, maxfun=fit$control$maxOuterIterations,
             feval=opt$feval, restarts=opt$nStationaryRestart,
             gap_after=paste(h$iter[which(diff(h$iter)>1)],collapse="|"),
             first_at_last=h$iter[same[1]], first_value=h$objf[same[1]],
             lowest_iter=h$iter[best], lowest_objf=h$objf[best],
             last_iter=h$iter[last], last_objf=h$objf[last],
             last_minus_lowest=h$objf[last]-h$objf[best],
             same_as_best=best %in% same, optimizer_objf=opt$value,
             reported_objf=fit$objf, reported_minus_lowest=fit$objf-h$objf[best],
             max_abs_final_vs_last=unname(distance[last]),
             final_at=paste(h$iter[distance<1e-10],collapse="|"),
             search_last=h$iter[before], search_last_minus_lowest=h$objf[before]-min(h$objf[1:before]),
             message=paste(fit$message,collapse=" | "), run_info=paste(fit$runInfo,collapse=" | "))
}

# Restore the initial inner state after each call, including stationarity probes.
# This callback is supplied to custom outer optimizers by nlmixr2est 7.2.1.
cold_bobyqa <- function(par, fn, gr, lower, upper, control, ...) {
  hold <- control$outerHold
  stopifnot(is.function(hold))
  score <- function(x) {
    hold(TRUE)
    on.exit(hold(FALSE))
    fn(x)
  }
  # A single hold is available. Do not nest the usual group hold around probes.
  control$outerHold <- NULL
  bobyqa <- foceiControl(outerOpt="bobyqa")$outerOptFun
  ans <- bobyqa(par, score, gr, lower, upper, control)
  score(ans$x) # Recorded in parHist and checked after the audit CSV is saved.
  ans
}

fit_one <- function(label) {
  alt <- label=="alternate"
  local <- label %in% c("refine","polish")
  start <- if (local) read.csv(file.path(args[1],"R_C109_fit.csv"))
  c109 <- make_model(alt,start)
  inner <- if (alt) "trust" else "n1qn1"
  ctl <- if (local) {
    foceiControl(sigdig=5, epsilon=1e-8, print=20, interaction=TRUE,
                 addProp="combined2", resetEtaP=0, rhobeg=.0001,
                 covMethod="", calcTables=TRUE, seed=109,
                 maxOuterIterations=5000, innerOpt=inner,
                 outerOpt=if (label=="polish") cold_bobyqa else "bobyqa")
  } else {
    foceiControl(sigdig=if (alt) 5 else 4, print=20, interaction=TRUE,
                 addProp="combined2", resetEtaP=0, rhobeg=.12,
                 covMethod="", calcTables=TRUE, seed=109,
                 maxOuterIterations=2000, innerOpt=inner)
  }
  fit <- nlmixr2(c109, d, est="focei", control=ctl)
  if (history_requested || local) {
    audit <- outer_history(fit,label)
    save_csv(audit,paste0(label,"_history"))
    if (label=="polish") {
      # Allow small numerical differences across builds. Keep all run_info.
      stopifnot(abs(audit$last_objf-audit$optimizer_objf)<1e-6,
                audit$search_last_minus_lowest<1e-5, audit$last_minus_lowest<1e-5,
                abs(audit$reported_minus_lowest)<1e-5, audit$max_abs_final_vs_last<1e-10)
    }
  }
  check_fit(fit,label,inner)
}

if (mode %in% c("refine","polish")) local_fit <- fit_one(mode)
if (mode %in% c("all","fit")) first <- fit_one("fit")
if (mode %in% c("all","alternate")) second <- fit_one("alternate")
if (mode=="all") {
  cat("Largest absolute parameter difference across two runs:", max(abs(first-second)), "\n")
}
