const Refresh = require('..')

module.exports = function boot(bundle, opts = {}) {
  const {
    connect = null,
    options = null,
    protocol = null,
    builtins = null,
    assets = null,
    attach = [],
    retry = 1000
  } = opts

  const refresh = new Refresh(bundle, { protocol, builtins, assets })

  // Before the graph starts, so that nothing it reports is missed.
  for (const fn of attach) fn(refresh)

  refresh
    // Connected even if the graph failed to start, so that the failure is
    // reported.
    .start()
    .catch(noop)
    .then(() => {
      if (connect !== null) keepConnected(refresh, connect, options, retry)
    })

  return refresh
}

// The server can be out of reach when the app starts, such as while iOS asks
// whether the app may use the local network, and can go away and come back.
// Every attempt that fails while it is gone fails the same way, and only the
// first of those is reported.
function keepConnected(refresh, connect, options, retry) {
  let last = null

  attempt()

  function attempt() {
    const stream = connect(options)

    let failed = false

    refresh.connect(stream)

    stream
      .on('error', (err) => {
        failed = true

        if (err.message !== last) refresh.report(err)

        last = err.message
      })
      .on('close', () => {
        // A connection that ended cleanly was made, so the next outage is new.
        if (!failed) last = null

        setTimeout(attempt, retry)
      })
  }
}

function noop() {}
