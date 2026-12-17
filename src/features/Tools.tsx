import { useState } from "react";
import { Braces, Layers, Regex, Hash } from "lucide-react";
import { Card, Modal } from "../components/UI";
import { message } from "../services/api";
const tools = ["JSON", "Base64", "Regex", "UUID"];
export function Tools({ query = "" }: { query?: string }) {
  const [tool, select] = useState(""),
    [output, set] = useState("");
  async function run(data: FormData, decode = false) {
    const text = String(data.get("input") || "");
    try {
      if (tool === "UUID") set(crypto.randomUUID());
      else if (tool === "JSON") set(JSON.stringify(JSON.parse(text), null, 2));
      else if (tool === "Base64") {
        if (decode)
          set(
            new TextDecoder("utf8", { fatal: true }).decode(
              Uint8Array.from(atob(text), (c) => c.charCodeAt(0)),
            ),
          );
        else
          set(
            btoa(
              Array.from(new TextEncoder().encode(text), (n) =>
                String.fromCharCode(n),
              ).join(""),
            ),
          );
      } else {
        const worker = new Worker("/assets/regex.js", { type: "module" });
        const timeout = setTimeout(() => {
          worker.terminate();
          set("Pattern took too long.");
        }, 1500);
        worker.onmessage = (e) => {
          clearTimeout(timeout);
          worker.terminate();
          set(e.data);
        };
        worker.postMessage([text, data.get("pattern")]);
      }
    } catch (e) {
      set(message(e));
    }
  }
  return (
    <Card title="Quick tools">
      <div className="tools">
        {[Braces, Layers, Regex, Hash].map(
          (Icon, i) =>
            tools[i].toLowerCase().includes(query.toLowerCase()) && (
              <button
                key={i}
                className="tool"
                onClick={() => {
                  select(tools[i]);
                  set(i === 3 ? crypto.randomUUID() : "");
                }}
              >
                <Icon />
                {tools[i]}
              </button>
            ),
        )}
      </div>
      {tool && (
        <Modal title={tool} close={() => select("")}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(
                new FormData(e.currentTarget),
                (e.nativeEvent as SubmitEvent).submitter?.id === "decode",
              );
            }}
          >
            {tool === "Regex" && (
              <input name="pattern" placeholder="Pattern" required />
            )}
            {tool !== "UUID" && (
              <textarea name="input" maxLength={250000} placeholder="Input" />
            )}
            <div>
              <button className="primary">
                {["Format", "Encode", "Match", "Generate"][tools.indexOf(tool)]}
              </button>{" "}
              {tool === "Base64" && <button id="decode">Decode</button>}
            </div>
            <textarea placeholder="Result" readOnly value={output} />
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(output)}
            >
              Copy
            </button>
          </form>
        </Modal>
      )}
    </Card>
  );
}
