# Run from the C58 --nlme --export directory. Keep the original fit intact.
suppressPackageStartupMessages(library(nlme))
options(warn=2)
ref <- read.csv("fit_C58.csv")
d <- read.csv("synthetic_C58.csv")
stopifnot(identical(ref$parameter, c("S0","ALPHA","FDM","ESYMP","IIV_S0","IIV_ALPHA","RESIDUAL")),
          all(is.finite(ref$nlme)), length(ref$nlme)==7, all(is.finite(ref$quadrature)),
          nrow(d)==4950, all(d$ID==rep(1:450, each=11)), all(table(d$TRT)==1650))
truth <- ref$simulated
q <- ref$quadrature
design <- function(data) {
  data$active <- with(data, ifelse(TRT==1, TIME, ifelse(TRT==2, pmax(0,TIME-TSW), 0)))
  data$before <- data$TIME-data$active
  data$onset <- -expm1(-.5*data$active)  # KON fixed as in the C58 exercise
  data
}
d <- design(d)
fit <- function(data, start=c(log(3), log(.1), .15, .2), control=list()) {
  nlme(DV ~ exp(b) + exp(s)*(before + active*(1-f*PETCL)) - z*onset,
       data=data, fixed=b+s+f+z ~ 1, random=pdDiag(b+s ~ 1), groups=~ID,
       start=start, method="ML", control=control)
}
estimates <- function(obj) {
  fe <- fixef(obj)
  v <- obj$sigma^2
  # Use unrounded variances for derivatives.
  unname(c(exp(fe[1:2]), fe[3:4], v*diag(as.matrix(obj$modelStruct$reStruct[[1]])), v))
}
tight <- list(tolerance=1e-6, pnlsMaxIter=40, pnlsTol=1e-5, minScale=1e-7, msMaxIter=100)
fits <- list(default=fit(d), quadrature_start=fit(d, c(log(q[1:2]),q[3:4])),
             tight=fit(d, control=tight), tight_nlm=fit(d, control=c(tight,list(opt="nlm"))))
params <- t(vapply(fits, estimates, numeric(7)))
colnames(params) <- ref$parameter
stopifnot(max(abs(params[1,]-ref$nlme))<1e-5,
          max(abs(sweep(params, 2, params[1,])))<.002)
sensitivity <- data.frame(setting=names(fits), params,
                          cor_FDM_ESYMP=vapply(fits, function(x) cov2cor(vcov(x))[3,4], numeric(1)))
print(sensitivity, row.names=FALSE)

# Fisher's identity: the marginal NLL gradient averages complete-data NLL
# gradients over the posterior, instead of plugging in the conditional modes.
# Integrate over log baseline and log slope. Use the nlme modes and a
# local Gauss-Newton scale only to place nodes, including at the SciPy fit.
scores <- function(order) {
  # Golub-Welsch rule for the standard normal, unweight to integrate in R^2.
  jacobi <- matrix(0, order, order)
  j <- seq_len(order-1)
  jacobi[cbind(j+1,j)] <- sqrt(j)
  eig <- eigen(jacobi+t(jacobi), symmetric=TRUE)
  nodes <- t(as.matrix(expand.grid(eig$values,eig$values)))
  logw <- 2*log(abs(eig$vectors[1,]))+eig$values^2/2
  weights <- as.vector(outer(logw,logw,"+"))
  eb <- ranef(fits$tight)
  p <- params["tight",]
  one <- function(idx) {
    eta <- unlist(eb[as.character(d$ID[idx[1]]),])
    w <- d$active[idx]*d$PETCL[idx]
    h <- d$onset[idx]
    time <- d$TIME[idx]
    center <- log(p[1:2])+eta
    jac <- cbind(exp(center[1]), exp(center[2])*(time-p[3]*w))
    U <- chol(crossprod(jac)/p[7]+diag(1/p[5:6]))
    pts <- cbind(center, backsolve(U,nodes)+center)
    base <- exp(pts[1,])
    slope <- exp(pts[2,])
    evaluate <- function(x) {
      exposure <- time-x[3]*w
      residual <- d$DV[idx]+x[4]*h-outer(rep(1,length(idx)),base)-outer(exposure,slope)
      # The Jacobian of the affine node transform cancels in normalized weights.
      penalty <- colSums((pts-log(x[1:2]))^2/x[5:6])
      lp <- weights-.5*(colSums(residual^2)/x[7]+penalty)[-1]
      prob <- exp(lp-max(lp))
      grad <- rbind(-base*colSums(residual), -slope*colSums(residual*exposure),
                    slope*colSums(residual*w), colSums(residual*h))/x[7]
      cbind(grad[,1], grad[,-1] %*% (prob/sum(prob)))
    }
    c(evaluate(p), evaluate(q)[,2])
  }
  matrix(rowSums(vapply(split(seq_len(nrow(d)),d$ID),one,numeric(12))),4)
}
coarse <- scores(29)
fine <- scores(39)
gradients <- data.frame(parameter=c("log_S0","log_ALPHA","FDM","ESYMP"),
                        tight_conditional=fine[,1], tight_marginal=fine[,2],
                        quadrature_marginal=fine[,3], max_change_29_39=apply(abs(coarse-fine),1,max))
print(gradients)
stopifnot(max(abs(coarse-fine))<.01, max(abs(fine[,1]))<.1, max(abs(fine[,3]))<.1,
          fine[3,2] < -30, fine[4,2] > 70)

# Paired stress tests. Hold the original arms and PETCL values fixed. New
# R seeds generate the two independent log effects and additive visit errors.
# The known-ETA regression is a simulation control only. Its third coefficient
# is -ALPHA*FDM, and the fourth is -ESYMP.
replicate_seed <- function(seed) {
  set.seed(seed)
  eb <- rnorm(450)[d$ID]*sqrt(truth[5])
  es <- rnorm(450)[d$ID]*sqrt(truth[6])
  eps <- rnorm(nrow(d))*sqrt(truth[7])
  run <- function(setting) {
    data <- d
    if (setting=="early_visits") {
      data$TIME <- rep(c(0,.5,1,2,4,8,12,12.5,13,15,24),450)
      data <- design(data)
    }
    scale <- if (setting=="half_eta_sd") .5 else 1
    noise <- if (setting=="half_noise_sd") eps/2 else eps
    w <- data$active*data$PETCL
    b <- exp(scale*eb)
    s <- exp(scale*es)
    data$DV <- truth[1]*b+truth[2]*s*(data$TIME-truth[3]*data$active*data$PETCL)-truth[4]*data$onset+noise
    message("seed ", seed, " ", setting)
    x <- estimates(fit(data))
    beta <- lm.fit(cbind(b,s*data$TIME,s*w,data$onset), data$DV)$coefficients
    data.frame(seed=seed, setting=setting, FDM=x[3], ESYMP=x[4],
               known_eta_FDM=-beta[3]/beta[2], known_eta_ESYMP=-beta[4], row.names=NULL)
  }
  do.call(rbind,lapply(c("original","half_eta_sd","half_noise_sd","early_visits"),run))
}
reps <- do.call(rbind,lapply(101:105,replicate_seed))
print(aggregate(. ~ setting, reps[,-1], mean))
original <- subset(reps,setting=="original")
stopifnot(all(is.finite(as.matrix(reps[,-2]))),
          all(original$ESYMP > truth[4]+.1),
          all(subset(reps, setting=="half_noise_sd")$ESYMP < original$ESYMP),
          all(subset(reps, setting=="half_eta_sd")$ESYMP < original$ESYMP),
          abs(mean(original$known_eta_ESYMP)-truth[4])<.05)
write.csv(sensitivity, "nlme_sensitivity.csv", row.names=FALSE)
write.csv(gradients, "nlme_scores.csv", row.names=FALSE)
write.csv(reps, "nlme_replicates.csv", row.names=FALSE)
