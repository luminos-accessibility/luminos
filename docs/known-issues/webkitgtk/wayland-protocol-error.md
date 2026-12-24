# WebKitGTK ends the program with "Error 71" on Wayland with an NVIDIA GPU

| Field               | Value                                                                          |
| ------------------- | ------------------------------------------------------------------------------ |
| Fix belongs in      | WebKitGTK                                                                      |
| Affects             | WebKitGTK with GTK 3 on Wayland and NVIDIA's driver, before 2.54.2             |
| Who is hurt         | Everyone with that driver whose distribution still has an older WebKitGTK      |
| Upstream            | Fixed, newer version: WebKit bug 324551, merged on 2026-10-05                  |
| Evidence            | Seen in our app on 2026-06-12; not tried again without the workaround          |
| Drop the workaround | With E8, once the oldest distribution we support has WebKitGTK 2.54.2 or newer |

## What goes wrong

WebKitGTK's DMABUF renderer turns on explicit synchronisation for the window and then
sends a buffer without the information that this requires. The compositor treats that as
a protocol error and closes the connection, which ends the whole program.

## Example

Start a Tauri application on a Wayland session with NVIDIA's driver. It ends at once
with:

```text
Gdk-Message: Error 71 (Protocol error) dispatching to Wayland display.
```

The fix went to WebKit's 2.54 branch on 2026-10-09, so 2.54.2 of 2026-10-23 should be
the first release with it. We concluded that from the dates; the release notes do not
name it. Transparent windows still have open problems with NVIDIA's driver
(tauri#14924).

## Our workaround

`crates/luminos-app/src/platform_env.rs` sets `GDK_BACKEND=x11` and
`WEBKIT_DISABLE_DMABUF_RENDERER=1` before GTK starts and keeps values the user has set.
Until E8 Luminos needs X11 anyway (D-27).

Guarded by `env_plan_sets_all_backend_vars_when_absent_on_x11`,
`env_plan_respects_existing_gdk_backend` and `env_plan_respects_existing_webkit_vars`.

## References

- [WebKit bug 324551](https://bugs.webkit.org/show_bug.cgi?id=324551) and
  [the change on the 2.54 branch](https://github.com/WebKit/WebKit/commit/4a295aa70d)
- [tauri#10702](https://github.com/tauri-apps/tauri/issues/10702), closed on 2026-11-30
  as fixed
- [tauri#14924](https://github.com/tauri-apps/tauri/issues/14924), open
