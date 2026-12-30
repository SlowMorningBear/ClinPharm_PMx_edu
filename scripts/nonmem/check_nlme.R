# One synthetic population, fit independently from the lesson's PRED syntax.
# The very small symptom offset gives little information on onset, so fix KON.
suppressPackageStartupMessages(library(nlme))
options(warn=2)
truth <- as.numeric(commandArgs(trailingOnly=TRUE))
stopifnot(length(truth)==8, all(is.finite(truth)))
d <- read.csv("synthetic_C58.csv")
stopifnot(nrow(d)==4950, length(unique(d$ID))==450, all(table(d$TRT)==1650))
d$active <- with(d, ifelse(TRT==1, TIME, ifelse(TRT==2, pmax(0,TIME-TSW), 0)))
d$before <- d$TIME - d$active
d$onset <- -expm1(-truth[5]*d$active)
fit <- nlme(DV ~ exp(b) + exp(s)*(before + active*(1-f*PETCL)) - z*onset,
            data=d, fixed=b+s+f+z ~ 1, random=pdDiag(b+s ~ 1), groups=~ID,
            start=c(b=log(3), s=log(.1), f=.15, z=.2), method="ML")
fixed <- unname(fixef(fit))
se <- sqrt(diag(vcov(fit)))
expected <- c(log(truth[1:2]), truth[3:4])
# nlme uses a linearization. Retain rather than hide discrepancies with the
# numerical marginal likelihood fit, particularly for the small symptom offset.
stopifnot(all(is.finite(fixed)), all(is.finite(se)), all(se>0))
zscore <- (fixed-expected)/se
variances <- as.numeric(VarCorr(fit)[,"Variance"])
stopifnot(all(is.finite(variances)), all(abs(variances/truth[6:8]-1)<.35))
result <- data.frame(parameter=c("S0","ALPHA","FDM","ESYMP","IIV_S0","IIV_ALPHA","RESIDUAL"),
                     simulated=truth[c(1:4,6:8)], nlme=c(exp(fixed[1:2]),fixed[3:4],variances),
                     nlme_fixed_z=c(zscore, rep(NA,3)))
for (i in which(abs(zscore)>=4)) {
  cat("nlme discrepancy exceeding 4 SE:", result$parameter[i], zscore[i], "\n")
}
print(result, row.names=FALSE)
write.csv(result, "nlme.csv", row.names=FALSE, na="")
cat(sprintf("nlme %s: C58 synthetic ML fit, %d individuals, %d records, KON fixed at %.3g\n",
            packageVersion("nlme"), length(unique(d$ID)), nrow(d), truth[5]))
