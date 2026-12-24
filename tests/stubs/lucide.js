// Unit tests cover logic only; icons are never rendered there.
module.exports = new Proxy({ __esModule: true }, { get: (t, name) => t[name] ?? (() => null) });
