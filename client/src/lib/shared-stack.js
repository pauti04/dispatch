let shared = "";

/**
 * A shared stack check carries its list after the #. This takes the list out of the address,
 * and runs before analytics and crash reports start, because both record the address.
 */
export function takeSharedStack() {
  if (window.location.pathname === "/stack" && window.location.hash.length > 1) {
    try {
      shared = decodeURIComponent(window.location.hash.slice(1));
    } catch {
      shared = "";
    }
    window.history.replaceState(window.history.state, "", "/stack");
  }
  return shared;
}
