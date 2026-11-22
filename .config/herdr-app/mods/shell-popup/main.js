import { View, div } from "gpui-kit";
import { terminals, spaces, focused, home, run, hc, notify, props, shared, setShared, closeOverlay, checking } from "herdr";

const KEY = "shell-popup.by-folder";
const isLive = (addr) => terminals().some((t) => t.address === addr && t.state === "live");

export default class ShellPopup extends View {
  init(_props, cx) {
    if (checking()) return;
    const overlay = props()?.overlay;
    const f = focused();
    const machine = spaces().find((s) => s.id === f?.space)?.machine ?? null;
    const cwd = f?.cwd || (machine ? null : home());
    const folder = `${machine ?? ""}:${cwd ?? "~"}`;
    cx.spawn(async (cx) => {
      let addr = null;
      let error = null;
      try {
        const byFolder = shared(KEY) ?? {};
        addr = isLive(byFolder[folder]) ? byFolder[folder] : null;
        const fresh = !addr;
        if (fresh) {
          const args = ["run", "--bg", "--no-parent", "--json"];
          if (machine) args.push("--on", machine);
          if (cwd) args.push("--cwd", cwd);
          const r = await hc(args);
          try {
            addr = JSON.parse(r.stdout).address ?? null;
          } catch {}
          if (addr) {
            const kept = Object.fromEntries(Object.entries(byFolder).filter(([, a]) => isLive(a)));
            setShared(KEY, { ...kept, [folder]: addr });
          } else {
            error = r.stderr?.trim() || `hc run exited with code ${r.code}`;
          }
        }
        const deadline = Date.now() + 2000;
        const printed = async () => !fresh || (await hc(["read", addr])).stdout.trim() !== "";
        while (addr && !(isLive(addr) && (await printed())) && Date.now() < deadline) {
          await new Promise((resolve) => cx.timer.after(16, resolve));
        }
        if (addr && !isLive(addr)) {
          error = `The window never listed shell ${addr}`;
          addr = null;
        }
      } catch (e) {
        error = String(e?.message ?? e);
        addr = null;
      } finally {
        if (overlay) closeOverlay(overlay);
      }
      if (addr) run("terminal.peek", { terminal: addr });
      else if (error) notify({ title: "Shell popup", body: error, level: "error" });
    });
  }

  render() {
    return div();
  }
}
