// On Vercel nothing runs between visits, so old weather is fetched again when somebody asks for the forecast.
const MIN = 60e3;

export function makeFreshener({ weather, jobs, now = Date.now, patience = 6000 }) {
  const tasks = [
    { every: 2 * MIN, run: (t) => weather.lightning(t) },
    { every: 5 * MIN, run: (t) => weather.nea(t) },
    {
      every: 30 * MIN,
      run: async (t) => {
        await weather.hourly(t);
        jobs.savePlans(t);
        jobs.lockForecasts(t);
      },
    },
  ].map((task) => ({ ...task, last: -Infinity, running: null }));

  const start = (task, t) => {
    task.last = t;
    task.running = Promise.resolve(task.run(t))
      .catch((e) => console.error('refresh failed:', e.message))
      .finally(() => (task.running = null));
    return task.running;
  };

  // Waits for fresh readings, but not forever. A feed that is too slow shows as "no reading", never as "all clear".
  return async function freshen() {
    const t = now(),
      jobsDue = tasks.map((task) => task.running ?? (t - task.last >= task.every ? start(task, t) : null));
    let timer;
    const enough = new Promise((done) => (timer = setTimeout(done, patience)));
    await Promise.race([Promise.all(jobsDue), enough]);
    clearTimeout(timer);
  };
}
