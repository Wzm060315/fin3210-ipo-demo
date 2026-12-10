function forecastInterval(model, values) {
  const estimate = model.terms.reduce((result, term, index) => {
    if (term[2] == null) return result;
    const value = values[index];
    if (!Number.isFinite(value)) throw new Error("所选模型缺少必要因子。");
    return result + (value - term[0]) / term[1] * term[2];
  }, model.intercept);
  const lower = Math.max(-1, estimate - model.radius);
  const upper = Math.max(lower, estimate + model.radius);
  return {estimate, lower, upper, direction: lower > 0 ? "up" : upper < 0 ? "down" : "uncertain"};
}
if (typeof module === "object") module.exports = {forecastInterval};
