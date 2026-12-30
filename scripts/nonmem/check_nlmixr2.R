# C58 synthetic fits tested with nlmixr2est 7.2.1 and rxode2 5.1.8.
# Run in the directory containing synthetic_C58.csv.
# Rscript /path/to/check_nlmixr2.R            -> nlmixr2.csv
# Rscript /path/to/check_nlmixr2.R warm       -> nlmixr2_warm.csv (needs nlmixr2.csv)
# Rscript /path/to/check_nlmixr2.R schedule   -> nlmixr2_schedule.csv
# Rscript /path/to/check_nlmixr2.R 400        -> nlmixr2_400.csv
# Rscript /path/to/check_nlmixr2.R smooth     -> nlmixr2_smooth.csv
# Rscript /path/to/check_nlmixr2.R stability  -> saem_extended.csv (seeds 61 to 66)
# ci-foce fits FOCE and FOCEI. ci-smooth runs one transformed SAEM fit (seed 58).
# Each SAEM run also writes a *_trace.csv with every 50th iteration.
suppressPackageStartupMessages(library(nlmixr2est))
options(rxode2.cores=1L)
d <- read.csv("synthetic_C58.csv")
stopifnot(nrow(d)==4950, length(unique(d$ID))==450, all(table(d$ID)==11),
          all(d$TRT %in% 0:2), all(table(d$TRT)==1650), !anyNA(d))
# Fixed KON of 0.5/month, as in the other C58 estimation exercises.
active <- with(d, ifelse(TRT==1, TIME, ifelse(TRT==2, pmax(0,TIME-TSW), 0)))
d$EXPOS <- active*d$PETCL
d$ONSET <- -expm1(-0.5*active)

args <- commandArgs(trailingOnly=TRUE)
stopifnot(length(args)<=1L)
mode <- if (length(args)) args[1] else "base"
# In 7.2.1 direct refinement starts halfway through the iterations.
# The 400 arm changes only the phase split. The schedule arm also changes
# total iterations and the update frequency of the two fixed-only effects.
trials <- data.frame(
  method=c("saem","saem_foce","saem_schedule","saem_400","saem_smooth"),
  burn=c(200L,200L,300L,400L,400L), em=c(300L,300L,100L,100L,100L),
  every=c(1L,1L,2L,1L,1L),
  row.names=c("base","warm","schedule","400","smooth"), stringsAsFactors=FALSE)
extended <- mode=="stability"
configuration <- switch(mode, stability="smooth", "ci-smooth"="smooth", "ci-foce"="base", mode)
stopifnot(configuration %in% rownames(trials))
trial <- trials[configuration, ]
prefix <- switch(mode, base="nlmixr2", stability="saem_extended", paste0("nlmixr2_", mode))
start <- data.frame(S0=3, ALPHA=.1, FDM=.15, ESYMP=.2,
                    IIV_S0=.1, IIV_ALPHA=.2, RESIDUAL=.4)
if (mode=="warm") {
  start <- subset(read.csv("nlmixr2.csv"), method=="foce")
  stopifnot(nrow(start)==1L)
}
# Substitute the selected initial values before rxode2 parses the model.
c58 <- eval(substitute(function() {
  ini({
    lb <- c(log(.5), log(S0), log(10))
    lslope <- c(log(.01), log(ALPHA), 0)
    fdm <- c(0, FDM, .95)
    esymp <- c(-2, ESYMP, 5)
    eta.b ~ IIV_S0
    eta.s ~ IIV_ALPHA
    add.sd <- sqrt(RESIDUAL)
  })
  model({
    baseval <- exp(lb + eta.b)
    slope <- exp(lslope + eta.s)
    pred <- baseval + slope*(t - fdm*EXPOS) - esymp*ONSET
    pred ~ add(add.sd)
  })
}, as.list(start)))

if (configuration=="smooth") {
  # Same starting values as 400. Logits enforce the FDM and ESYMP ranges
  # inside the prediction. Dividing by four moderates ESYMP's local slope.
  # Keep the two log means linear in the ETAs and check their final ranges.
  c58 <- eval(substitute(function() {
    ini({
      lb <- log(S0)
      lslope <- log(ALPHA)
      ufdm <- log(FDM/(.95-FDM))
      usymp <- 4*log((ESYMP+2)/(5-ESYMP))
      eta.b ~ IIV_S0
      eta.s ~ IIV_ALPHA
      add.sd <- sqrt(RESIDUAL)
    })
    model({
      baseval <- exp(lb + eta.b)
      slope <- exp(lslope + eta.s)
      fdm <- .95/(1 + exp(-ufdm))
      esymp <- -2 + 7/(1 + exp(-usymp/4))
      pred <- baseval + slope*(t - fdm*EXPOS) - esymp*ONSET
      pred ~ add(add.sd)
    })
  }, as.list(start)))
}

# Apply the same inverse links to the final estimates and the trace.
restore_effects <- function(x) {
  if (configuration=="smooth") {
    x[["ufdm"]] <- .95*plogis(x[["ufdm"]])
    x[["usymp"]] <- -2 + 7*plogis(x[["usymp"]]/4)
    names(x)[names(x)=="ufdm"] <- "fdm"
    names(x)[names(x)=="usymp"] <- "esymp"
  }
  x
}

estimates <- function(fit, method, seed) {
  theta <- restore_effects(fit$theta)
  # Retain every extended fit for the separate bounds and likelihood audit.
  if (configuration=="smooth" && !extended) {
    stopifnot(exp(theta[["lb"]])>=.5, exp(theta[["lb"]])<=10,
              exp(theta[["lslope"]])>=.01, exp(theta[["lslope"]])<=1)
  }
  omega <- fit$omega
  stopifnot(all(c("lb","lslope","fdm","esymp","add.sd") %in% names(theta)),
            all(is.finite(theta)), theta[["add.sd"]]>0,
            all(diag(omega)>0), omega["eta.b","eta.s"]==0)
  data.frame(method=method, seed=seed, S0=exp(theta[["lb"]]),
             ALPHA=exp(theta[["lslope"]]), FDM=theta[["fdm"]],
             ESYMP=theta[["esymp"]], IIV_S0=omega["eta.b","eta.b"],
             IIV_ALPHA=omega["eta.s","eta.s"], RESIDUAL=theta[["add.sd"]]^2)
}

# Retain both numerical optimizer warnings and the SAEM trajectories.
# Completion of the requested iteration count does not establish convergence.
summarize_fit <- function(fit, method, seed) {
  print(fit$runInfo)
  history <- restore_effects(fit$parHist)
  trace <- NULL
  if (method=="saem") {
    expected <- trial$burn + trial$em
    stopifnot(tail(history$iter, 1)==expected, fit$control$seed==seed,
              !fit$control$boundedTransform, fit$control$nonMuTheta=="regress",
              fit$control$nonMuThetaEvery==trial$every)
    method <- trial$method
    trace <- data.frame(method=method, seed=seed, history[history$iter %% 50==0, ],
                        check.names=FALSE)
    print(trace)
  } else {
    stopifnot(fit$control$interaction==(method=="focei"))
    print(fit$message)
    print(c(reported=fit$objf, lowest=min(history$objf)), digits=12)
  }
  list(row=estimates(fit, method, seed), trace=trace)
}

run_fit <- function(method, seed) {
  ctl <- if (method=="saem") {
    # Keep log-mean + ETA linear. With boundedTransform=FALSE nlmixr2est
    # 7.2.1 reports that SAEM ignores fixed-effect bounds.
    saemControl(seed=seed, print=50, nmc=1, boundedTransform=FALSE,
                nBurn=trial$burn, nEm=trial$em,
                nonMuTheta="regress", nonMuThetaEvery=trial$every,
                covMethod="", calcTables=FALSE)
  } else {
    foceiControl(seed=seed, print=20, sigdig=6, resetEtaP=0, rhobeg=.03,
                 covMethod="", calcTables=FALSE)
  }
  fit <- nlmixr2(c58, d, est=method, control=ctl)
  summarize_fit(fit, method, seed)
}

cat(sprintf("nlmixr2est %s, rxode2 %s, %d people, %d observations\n",
            packageVersion("nlmixr2est"), packageVersion("rxode2"),
            length(unique(d$ID)), nrow(d)))
if (mode=="ci-foce") {
  fits <- list(run_fit("foce", 42L), run_fit("focei", 42L))
} else if (mode=="ci-smooth") {
  fits <- list(run_fit("saem", 58L))
} else if (extended) {
  # Only this additional cohort of seeds gets a status column. Keep the
  # original CSV schemas intact for the three-seed regression benchmark.
  fits <- lapply(61:66, function(seed) {
    tryCatch({
      res <- run_fit("saem", seed)
      res$row$status <- "ok"
      res
    }, error=function(e) {
      message("Seed ", seed, " failed: ", conditionMessage(e))
      row <- data.frame(method=trial$method, seed=seed, S0=NA_real_, ALPHA=NA_real_,
                        FDM=NA_real_, ESYMP=NA_real_, IIV_S0=NA_real_,
                        IIV_ALPHA=NA_real_, RESIDUAL=NA_real_,
                        status=paste("error", conditionMessage(e)))
      list(row=row, trace=NULL)
    })
  })
} else {
  methods <- c(if (mode=="base") c("foce","focei"), rep("saem",3))
  seeds <- c(if (mode=="base") c(42L,42L), 58:60)
  fits <- Map(run_fit, methods, seeds)
}
result <- do.call(rbind, lapply(fits, "[[", "row"))
history <- do.call(rbind, lapply(fits, "[[", "trace"))
print(result, row.names=FALSE)
write.csv(result, paste0(prefix, ".csv"), row.names=FALSE)
if (!is.null(history)) write.csv(history, paste0(prefix, "_trace.csv"), row.names=FALSE)
