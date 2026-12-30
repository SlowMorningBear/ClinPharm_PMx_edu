"""Fixed, synthetic inputs for equation checks. All times use each lesson's own units."""
from dataclasses import dataclass


@dataclass
class Trial:
    case: str
    name: str
    theta: tuple[float, ...]  # starting values, including fixed parameters
    cov: dict[str, float]
    times: tuple[float, ...]  # observation times, including repeated times in input order
    doses: tuple[tuple[float, float, float], ...] = ()  # time, amount, rate (0 = bolus), compartment 1
    eta: tuple[float, ...] = ()  # omitted random terms are zero
    eps: tuple[float, ...] = ()
    rows: tuple[dict[str, float], ...] = ()  # optional per-observation overrides, one per time
    mixnum: int = 1
    changed_theta: tuple[int, ...] = ()  # one-based indices for sensitivity checks

    def records(self):
        for i, t in enumerate(self.times):
            yield t, {**self.cov, **(self.rows[i] if self.rows else {}), 'TIME': t}
