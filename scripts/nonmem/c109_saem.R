# Rscript --vanilla scripts/nonmem/c109_saem.R DATA_DIR OUT_DIR [SEED ... | long]
# nlmixr2est 7.2.1, rxode2 5.1.8 and a C toolchain.
suppressPackageStartupMessages(library(nlmixr2est))
options(rxode2.cores=1L)
args <- commandArgs(trailingOnly=TRUE)
stopifnot(length(args)>=2L)
out <- args[2]
dir.create(out, recursive=TRUE, showWarnings=FALSE)
requested <- args[-(1:2)]
long <- identical(requested,"long")
iterations <- if (long) c(400L,300L) else c(200L,200L)
seeds <- if (long) 109L else if (!length(requested)) 109:111 else {
  stopifnot(all(grepl("^[0-9]+$",requested)))
  as.integer(requested)
}
stopifnot(!anyNA(seeds), all(seeds>0), !anyDuplicated(seeds))
cat(sprintf("nlmixr2est %s, rxode2 %s\n",packageVersion("nlmixr2est"),packageVersion("rxode2")))

raw <- read.csv(file.path(args[1],"c109_data.csv"))
visits <- c(0,.125,.25,.5,1,2,4,8,12,24,48,72,120,168)
ii <- raw$EVID==0
obs <- raw[ii,]
doses <- raw[!ii,]
stopifnot(identical(names(raw), c("ID","TIME","AMT","DV","MDV","EVID","WT","AGE","SEX")),
          all(is.finite(as.matrix(raw))), nrow(raw)==4200L,
          all(raw$ID==rep(1:300,each=14)), all(raw$TIME==rep(visits,300)),
          all(raw$MDV==raw$EVID), all(raw$EVID==(raw$TIME==0)),
          all(obs$AMT==0), sum(obs$DV<0)==163L, all(doses$AMT %in% c(5,50)),
          all(raw$WT>0), all(raw$AGE>0), all(raw$SEX %in% 0:1),
          nrow(unique(raw[c("ID","AGE","WT","SEX")]))==300L,
          length(with(doses,table(AMT,WT,AGE,SEX)))==60L,
          all(with(doses,table(AMT,WT,AGE,SEX))==5L))

# A mg dose becomes micrograms so linCmt() returns micrograms/L = ng/mL.
d <- raw
d$AMT <- d$AMT*1000
d$CMT <- ifelse(ii,2L,1L)
# For binary SEX, exp(sexcl*SEX) = 1 + expm1(sexcl)*SEX exactly.
d$LAGE <- log(d$AGE/45)
c109 <- function() {
  ini({
    lcl <- log(7)
    lvc <- log(55)
    lq <- log(5)
    lvp <- log(75)
    lka <- 0
    agecl <- 0
    sexcl <- 0
    prop.sd <- .18
    add.sd <- .8
    eta.cl ~ .12
    eta.vc ~ .14
    eta.vp ~ .16
    eta.ka ~ .16
  })
  model({
    cl <- exp(lcl + agecl*LAGE + sexcl*SEX + eta.cl) * (WT/70)^.75
    v <- exp(lvc + eta.vc) * (WT/70)
    q <- exp(lq) * (WT/70)^.75
    vp <- exp(lvp + eta.vp) * (WT/70)
    ka <- exp(lka + eta.ka)
    cp <- linCmt()
    cp ~ prop(prop.sd) + add(add.sd)
  })
}

etas <- c("eta.cl","eta.vc","eta.vp","eta.ka")
# Convert estimates and trace to the same physical units.
restore <- function(t, om) {
  data.frame(CL=exp(t[["lcl"]]), V2=exp(t[["lvc"]]), Q=exp(t[["lq"]]),
             V3=exp(t[["lvp"]]), KA=exp(t[["lka"]]), AGE=t[["agecl"]],
             SEX=expm1(t[["sexcl"]]), PROP=t[["prop.sd"]], ADD=t[["add.sd"]],
             OMEGA_CL=om[[1]], OMEGA_V2=om[[2]], OMEGA_V3=om[[3]], OMEGA_KA=om[[4]])
}

# Single-dose biexponential convolution, using the original mg and covariates.
predict_ref <- function(p, eta) {
  z <- as.matrix(eta)[obs$ID,,drop=FALSE]
  w <- obs$WT/70
  cl <- p$CL*w^.75*(obs$AGE/45)^p$AGE*(1+p$SEX*obs$SEX)*exp(z[,1])
  vc <- p$V2*w*exp(z[,2])
  q <- p$Q*w^.75
  vp <- p$V3*w*exp(z[,3])
  ka <- p$KA*exp(z[,4])
  k10 <- cl/vc
  k21 <- q/vp
  s <- k10 + q/vc + k21
  alpha <- (s + sqrt(s^2 - 4*k10*k21))/2
  beta <- k10*k21/alpha
  integral <- function(k) {
    gap <- abs(k-ka)
    exp(-pmin(k,ka)*obs$TIME)*ifelse(gap==0,obs$TIME,-expm1(-gap*obs$TIME)/gap)
  }
  1000*doses$AMT[obs$ID]*ka/(vc*(alpha-beta)) *
    ((alpha-k21)*integral(alpha)+(k21-beta)*integral(beta))
}

audit <- function(fit, seed) {
  ctl <- fit$control
  t <- fit$theta
  om <- fit$omega[etas,etas]
  p <- restore(t,diag(om))
  tab <- as.data.frame(fit)
  eta <- fit$eta
  hist <- fit$parHist
  stopifnot(ctl$seed==seed, ctl$addProp=="combined2", !ctl$boundedTransform,
            ctl$nonMuTheta=="regress", identical(as.integer(ctl$mcmc$niter),iterations),
            identical(as.integer(ctl$mcmc$nmc),1L),
            identical(as.integer(hist$iter),seq_len(sum(iterations))),
            length(t)==9, nrow(fit$omega)==4, all(om[upper.tri(om)]==0),
            all(is.finite(unlist(p))), all(p[-(6:7)]>0), abs(p$AGE)<=1, abs(p$SEX)<=.5,
            all(c("ID","TIME","DV","dosenum","PRED","IPRED","IWRES") %in% names(tab)),
            nrow(eta)==300, all(as.character(eta$ID)==as.character(1:300)),
            nrow(tab)==3900, all(as.character(tab$ID)==as.character(obs$ID)),
            all(tab$TIME==obs$TIME), all(tab$DV==obs$DV), all(tab$dosenum==1))
  effects <- eta[etas]
  pred <- predict_ref(p, 0*effects)
  ipred <- predict_ref(p, effects)
  w <- sqrt((ipred*p$PROP)^2+p$ADD^2)
  errors <- c(max_abs_pred=max(abs(pred-tab$PRED)),
              max_abs_ipred=max(abs(ipred-tab$IPRED)),
              max_abs_iwres=max(abs((obs$DV-ipred)/w-tab$IWRES)))
  print(errors)
  stopifnot(all(errors<1e-6))
  trajectory <- restore(hist,hist[paste0("V(",etas,")")])
  stopifnot(max(abs(tail(trajectory,1)-p))<1e-10)
  trace <- data.frame(seed=seed,iter=hist$iter,trajectory)
  diagnostics <- data.frame(seed=seed,nBurn=ctl$mcmc$niter[1],nEm=ctl$mcmc$niter[2],nmc=ctl$mcmc$nmc,
                            doses=nrow(doses),observations=nrow(tab),negative_dv=sum(tab$DV<0),
                            as.list(errors),iwres_mean=mean(tab$IWRES),iwres_sd=sd(tab$IWRES),
                            message=paste(fit$message,collapse=" | "),
                            run_info=paste(fit$runInfo,collapse=" | "))
  list(row=data.frame(seed=seed,status="ok",p), diag=diagnostics, trace=trace[trace$iter%%50==0,])
}

run <- function(seed) {
  ctl <- saemControl(seed=seed, print=50, nmc=1, boundedTransform=FALSE,
                     nBurn=iterations[1], nEm=iterations[2], addProp="combined2",
                     nonMuTheta="regress", covMethod="", calcTables=TRUE)
  fit <- nlmixr2(c109,d,est="saem",control=ctl)
  audit(fit,seed)
}

# Keep failed attempts visible and return a failing process status after export.
run_one <- function(seed) {
  warnings <- character()
  result <- tryCatch(
    withCallingHandlers(run(seed),warning=function(w) {
      warnings <<- c(warnings,conditionMessage(w))
    }), error=function(e) {
      message("Seed ",seed," failed: ",conditionMessage(e))
      empty <- restore(as.list(setNames(rep(NA_real_,9),c("lcl","lvc","lq","lvp","lka",
                         "agecl","sexcl","prop.sd","add.sd"))),rep(NA_real_,4))
      list(row=data.frame(seed=seed,status="error",empty),diag=data.frame(
        seed=seed,nBurn=NA,nEm=NA,nmc=NA,doses=nrow(doses),observations=nrow(obs),
        negative_dv=sum(obs$DV<0),max_abs_pred=NA,max_abs_ipred=NA,max_abs_iwres=NA,
        iwres_mean=NA,iwres_sd=NA,message=conditionMessage(e),run_info=""))
    })
  result$diag$warnings <- paste(warnings,collapse=" | ")
  print(result$row)
  result
}

fits <- lapply(seeds,run_one)
save_csv <- function(key,suffix) {
  rows <- do.call(rbind,lapply(fits,"[[",key))
  prefix <- if (long) "saem_long" else "saem"
  if (!is.null(rows)) write.csv(rows,file.path(out,paste0(prefix,suffix,".csv")),row.names=FALSE)
}
save_csv("row","")
save_csv("trace","_trace")
save_csv("diag","_diag")
stopifnot(all(vapply(fits,function(x) x$row$status=="ok",logical(1))))
