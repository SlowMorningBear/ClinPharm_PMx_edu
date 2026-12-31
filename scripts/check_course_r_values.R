# Called after the downloaded source is run in a fresh R process.
# Check synthetic arithmetic and decision boundaries, not clinical validity.
case_id <- commandArgs(TRUE)[3]
rerun <- function(pattern, replacement) {
  code <- readLines(commandArgs(TRUE)[1], warn = FALSE)
  stopifnot(length(pattern) == length(replacement))
  for (i in seq_along(pattern)) {
    stopifnot(sum(grepl(pattern[i], code, fixed = TRUE)) == 1)
    code <- sub(pattern[i], replacement[i], code, fixed = TRUE)
  }
  env <- new.env(parent = parent.env(globalenv()))
  out <- capture.output(eval(parse(text = code), env))
  list(values = env, text = paste(out, collapse = "\n"))
}

if (case_id == "C111") {
  x <- c(1.19, 1.20, 2.80, 2.806)
  stopifnot(identical(vapply(x, window_status, ""), c(
    "BELOW EFFICACY FLOOR", "INSIDE WINDOW", "INSIDE WINDOW", "ABOVE SAFETY CEILING")))
  high <- rerun("HighFat = 1.62", "HighFat = 3.05")
  stopifnot(grepl("2.8060x -> ABOVE SAFETY CEILING", high$text, fixed = TRUE))
}

if (case_id == "C10") {
  fixture <- summarize_tier(c(1, 2, 3, 4, 5), c(2, 3, 4))
  stopifnot(fixture$Median_in_band, fixture$In_band == 3, fixture$In_band_pct == 60,
            all(round(adult_band[c(1, 3)], 1) == c(54.8, 156.6)),
            all(res$Median_in_band), all(res$N == 2000),
            identical(res$In_band, c(1606L, 1812L, 1840L)),
            all(abs(res$In_band_pct - c(80.3, 90.6, 92)) < 1e-10))
}

if (case_id == "C108") {
  adj <- slopes["Adjusted", ]
  stopifnot(abs(adj$Slope - 0.024774) < 1e-6, abs(adj$P - 0.12125) < 1e-4,
            abs(adj$Low95 + 0.006562) < 1e-6, abs(adj$High95 - 0.05611) < 1e-6,
            !within_bounds, all(tapply(sev_r, dose_r, sum) == c(13, 17)))
  for (beta in c(0, 0.004, 0.05)) {
    for (seed in c(108, 2026)) {
      variant <- rerun(c("beta_auc <- 0.004", "set.seed(108)"),
                       c(sprintf("beta_auc <- %g", beta), sprintf("set.seed(%d)", seed)))
      e <- variant$values
      stopifnot(!any(grepl("TRUE FLAT", variant$text)), e$beta_auc == beta,
                all(abs(e$logit_eff_true - (0.35 + beta * e$auc_300 - 1.55 * e$severe)) < 1e-12),
                e$within_bounds == all(abs(unlist(e$slopes["Adjusted", c("Low95", "High95")])) <= 0.01))
    }
  }
}

if (case_id == "C70") {
  stopifnot(identical(vapply(c(89.999, 90, 90.001), qh_status, ""), c("BELOW", "EQUAL", "ABOVE")))
  methods <- c("25, 12, 5" = "Simple", "29, 39.5, 5.5" = "MLP", "30, 39.5, 5.5" = "Simple",
               "25, 12, 36.5" = "MLP", "25, 12, 37" = "BRW")
  for (triple in names(methods)) {
    changed <- rerun("14, 12, 26", triple)
    stopifnot(changed$values$method == methods[[triple]])
    if (triple == "25, 12, 5") stopifnot(grepl("BELOW reference", changed$text))
  }
}

if (case_id == "C105") {
  stopifnot(round(extra_obs, 2) == 512.45, round(total_obs, 2) == 1932.45,
            round(100 * extra_obs / total_obs, 2) == 26.52, round(pct_ext48, 1) == 37.9,
            round(100 * (auc48_lin / auc48_lul - 1), 1) == 0.8)
}
if (case_id == "C23") {
  stopifnot(all(is.na(milk_only$MP_Ratio)), all(paired$MP_Ratio == 1.6),
            all(round(milk_only$RID_pct, 2) == c(2.08, 2.77)),
            identical(milk_only$RID_pct, paired$RID_pct), abs(paired$EID_mg_kg_d[1] - 0.032) < 1e-12)
}
if (case_id == "C02") {
  for (m in list(orr, tox)) stopifnot(all(m[, "Lo95"] < m[, "Pct"] & m[, "Pct"] < m[, "Hi95"]))
  stopifnot(abs(orr[1, "Lo95"] - 39.53) < 0.01, abs(tox[1, "Hi95"] - 39.97) < 0.01)
}
if (case_id == "C12") {
  x <- scenarios
  x$fu_Ratio <- 1
  x$Total_Ratio <- c(1.996, 2, 2.999, 3, 3.1)
  stopifnot(all(make_forest(x)$Unbound_band == c("<2", "[2,3)", "[2,3)", ">=3", ">=3")),
            all(abs(forest_tbl$Total * scenarios$fu_Ratio - forest_tbl$Unbound) < 1e-12))
}
if (case_id == "C14") {
  x <- subset(out, Act_MBq == 8)
  stopifnot(all(x$RBE5_GyRBE == c(19.8, 24.3, 28.8)), all(x$Exceeds_23GyRBE == c(0, 1, 1)))
}
if (case_id == "C16") {
  stopifnot(all(summary_q$C1_DLT == c(10, 12.5, 22.5, 10)),
            all(summary_q$DOSE_RED_6M == c(30, 37.5, 70, 77.5)),
            abs(exp(coef(fit_red)["AUC"] * 30) - 2.01) < 0.005)
}
if (case_id == "C18") {
  stopifnot(identical(all.vars(formula(fit_mech)), c("G34_NEUT", "REGION", "UGT1A1_PM", "SN38_AUC")),
            abs(coef(fit_mech)["REGIONUS_EU"] - 0.1525) < 1e-4)
}
if (case_id == "C34") {
  example <- eval_rsabe(log(0.95), 0.068, 42, 0.455, 42)
  stopifnot(example$CV_WR_pct == 48, example$FDA_RSABE_Pass, example$EMA_ABEL_Pass,
            all(example$CI90_pct == c(84.73, 106.51)))
}
