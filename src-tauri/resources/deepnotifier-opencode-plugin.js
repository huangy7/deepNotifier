// deepNotifier OpenCode integration. Supports both the V1 plugin hooks and
// the V2 setup/event APIs without requiring a package dependency.
const PORT = __DEEPNOTIFIER_PORT__
const APPROVAL_ENABLED = __DEEPNOTIFIER_APPROVAL_ENABLED__
const approvalIDs = new Map()
const lastPrompts = new Map()

async function post(eventType, body) {
  try {
    await fetch(`http://localhost:${PORT}/hook/cli`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        cli_id: "opencode",
        cli_name: "OpenCode",
        event_type: eventType,
        pid: process.pid,
        ...body,
      }),
      signal: AbortSignal.timeout(5000),
    })
  } catch {
    // Notifications must never interrupt the coding session.
  }
}

function eventSessionID(event) {
  const properties = event?.properties ?? {}
  return properties.sessionID ?? properties.info?.sessionID ?? properties.session?.id
}

function toastMessage(event) {
  return event?.properties?.message ?? event?.properties?.title ?? "OpenCode notification"
}

function approvalKey(input) {
  return input?.callID ?? input?.toolCallID ?? input?.id ?? input?.sessionID
}

function promptFromMessages(response) {
  const messages = response?.data ?? response ?? []
  if (!Array.isArray(messages)) return undefined
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index]
    if (message?.info?.role !== "user") continue
    const text = (message.parts ?? [])
      .filter((part) => part.type === "text" && !part.synthetic)
      .map((part) => part.text)
      .join("\n")
      .trim()
    if (text) return text
  }
  return undefined
}

async function v1Context(client, sessionID) {
  if (!sessionID) return {}
  const context = { session_id: sessionID }
  try {
    const response = await client.session.get({ path: { id: sessionID } })
    const title = response?.data?.title ?? response?.title
    if (title) context.session_title = title
  } catch {}
  try {
    const response = await client.session.messages({ path: { id: sessionID } })
    const prompt = promptFromMessages(response)
    if (prompt) {
      context.prompt = prompt
      lastPrompts.set(sessionID, prompt)
    }
  } catch {}
  if (!context.prompt && lastPrompts.has(sessionID)) {
    context.prompt = lastPrompts.get(sessionID)
  }
  return context
}

export async function DeepNotifier({ client }) {
  return {
    event: async ({ event }) => {
      const sessionID = eventSessionID(event)
      if (event.type === "message.updated" && event.properties?.info?.role === "user") {
        await post("session_context", await v1Context(client, sessionID))
      } else if (event.type === "session.idle") {
        await post("stop", await v1Context(client, sessionID))
      } else if (event.type === "tui.toast.show") {
        await post("notification", {
          ...(await v1Context(client, sessionID)),
          message: toastMessage(event),
        })
      }
    },
    "tool.execute.before": async (input) => {
      if (!APPROVAL_ENABLED) return
      const approvalID = crypto.randomUUID()
      approvalIDs.set(approvalKey(input), approvalID)
      await post("pretooluse", {
        approval_id: approvalID,
        session_id: input.sessionID,
        tool_name: input.tool,
      })
    },
    "tool.execute.after": async (input) => {
      if (!APPROVAL_ENABLED) return
      const key = approvalKey(input)
      const approvalID = approvalIDs.get(key)
      approvalIDs.delete(key)
      if (approvalID) {
        await post("posttooluse", {
          approval_id: approvalID,
          session_id: input.sessionID,
          tool_name: input.tool,
        })
      }
    },
  }
}

async function setupV2(ctx) {
  const directory = ctx.location?.directory
  const controller = new AbortController()

  async function context(sessionID) {
    if (!sessionID) return { cwd: directory }
    const result = { session_id: sessionID, cwd: directory }
    try {
      const session = await ctx.session.get({ sessionID })
      if (session?.title) result.session_title = session.title
    } catch {}
    if (lastPrompts.has(sessionID)) result.prompt = lastPrompts.get(sessionID)
    return result
  }

  await ctx.session.hook("prompt", async (event) => {
    const prompt = event.prompt?.text?.trim()
    if (prompt) lastPrompts.set(event.sessionID, prompt)
    await post("session_context", await context(event.sessionID))
  })

  if (APPROVAL_ENABLED) {
    await ctx.tool.hook("execute.before", async (event) => {
      const approvalID = crypto.randomUUID()
      approvalIDs.set(approvalKey(event), approvalID)
      await post("pretooluse", {
        approval_id: approvalID,
        session_id: event.sessionID,
        tool_name: event.tool,
      })
    })
    await ctx.tool.hook("execute.after", async (event) => {
      const key = approvalKey(event)
      const approvalID = approvalIDs.get(key)
      approvalIDs.delete(key)
      if (approvalID) {
        await post("posttooluse", {
          approval_id: approvalID,
          session_id: event.sessionID,
          tool_name: event.tool,
        })
      }
    })
  }

  void (async () => {
    try {
      const events = ctx.event.subscribe({
        signal: controller.signal,
        types: ["session.execution.succeeded", "tui.toast.show"],
      })
      for await (const event of events) {
        const sessionID = eventSessionID(event)
        if (event.type === "session.execution.succeeded") {
          await post("stop", await context(sessionID))
        } else if (event.type === "tui.toast.show") {
          await post("notification", {
            ...(await context(sessionID)),
            message: toastMessage(event),
          })
        }
      }
    } catch {
      // An aborted event stream is normal during plugin reload/shutdown.
    }
  })()

  return () => controller.abort()
}

export default {
  id: "deepnotifier",
  setup: setupV2,
  server: DeepNotifier,
}
