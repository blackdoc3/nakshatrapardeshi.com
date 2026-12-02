export function calculateSystem(demand, capacities) {
    if (!Number.isFinite(demand) || demand < 0 || capacities.length !== 3 || capacities.some(n => !Number.isFinite(n) || n <= 0))
        throw new RangeError('Use non-negative demand and three positive finite capacities.');
    const capacity = Math.min(...capacities);
    const throughput = Math.min(demand, capacity);
    return { throughput, backlog: Math.max(0, demand - throughput), utilisation: Math.round(throughput / capacity * 100), capacity, bottlenecks: capacities.flatMap((n, i) => n === capacity ? [i] : []), demandLimited: demand < capacity };
}
