"""C58 MCMC-SAEM using exact complete-data sufficient statistics.

Latent variables are log baseline and log slope. Conditional on them, the two
treatment effects are linear coefficients. This is specific to fixed KON and
homoscedastic observations. No target values are used during optimization.
"""
import numpy as np

from .foce import conditional


def fit_saem(data, seed, burn=600, iterations=600, chains=3):
    t, y, weighted, onset = data
    rng = np.random.default_rng(seed)
    p = np.array([np.log(3), np.log(.1), .15, .2, *np.log([.1, .2, .4])])
    n, visits = t.shape
    history = []
    accepted = 0
    # Student-t independence proposals per subject, with support on R^2.
    # Refresh centers from the population fit, never from the proposed draw.
    df = 5
    for k in range(burn+iterations):
        if k % 25 == 0:
            centers, scale = conditional(data, p, proposal=True)
            inverse = np.linalg.inv(scale)
        if k == 0:
            latent = np.tile(centers, (chains, 1, 1))

        variances = np.exp(p[4:])
        x = t-p[2]*weighted
        adjusted = y+p[3]*onset

        def log_ratio(point):
            # log posterior minus log proposal. Constants cancel within subject.
            base, slope = np.exp(point).transpose(2, 0, 1)[..., None]
            error = adjusted-base-slope*x
            cost = np.sum(error**2, axis=2)/variances[2]
            cost += np.sum((point-p[:2])**2/variances[:2], axis=2)
            u = np.einsum('nij,cnj->cni', inverse, point-centers)
            return .5*((df+2)*np.log1p(np.sum(u*u, axis=2)/df)-cost)

        # Two Metropolis-Hastings sweeps, persisting the chain between updates.
        current = log_ratio(latent)
        for _ in range(2):
            z = rng.normal(size=latent.shape)/np.sqrt(rng.chisquare(df, (chains, n, 1))/df)
            candidate = centers + np.einsum('nij,cnj->cni', scale, z)
            proposed = log_ratio(candidate)
            accept = np.log(rng.random(current.shape)) < proposed-current
            accepted += accept.sum()
            current = np.where(accept, proposed, current)
            latent = np.where(accept[..., None], candidate, latent)

        # E step. Average sufficient statistics, not estimates or completed fits.
        base, slope = np.exp(latent).transpose(2, 0, 1)[..., None]
        design = np.stack((y-base-slope*t, slope*weighted, np.broadcast_to(onset, (chains,n,visits))))
        design = design.reshape(3, -1)
        gram = design @ design.T / design.shape[1]
        moments = np.r_[latent.mean((0, 1)), (latent**2).mean((0, 1)), gram.ravel()]
        if k < burn:
            stats = moments
        else:
            stats += (k-burn+1)**(-.7)*(moments-stats)

        # M step. The positive definite 2 x 2 system has an interior solution
        # for this exercise. Guard the original control stream bounds explicitly.
        matrix = stats[4:].reshape(3, 3)
        effects = np.linalg.solve(matrix[1:, 1:], -matrix[1:, 0])
        if not (0 <= effects[0] <= .95 and -2 <= effects[1] <= 5):
            raise ArithmeticError('C58 needs a constrained M step')
        coef = np.r_[1., effects]
        variances = np.r_[stats[2:4]-stats[:2]**2, coef @ matrix @ coef]
        if np.any(variances <= 0):
            raise ArithmeticError('Invalid SAEM variance')
        p = np.r_[stats[:2], effects, np.log(variances)]
        history.append(p)
    rate = accepted/(2*chains*n*(burn+iterations))
    drift = abs(np.mean(history[-100:-50], axis=0)-np.mean(history[-50:], axis=0)).max()
    if not (.1 < rate < 1 and drift < .02 and np.isfinite(p).all()):
        raise ArithmeticError(f'Unstable SAEM chain: acceptance {rate}, drift {drift}')
    return p, rate, drift
