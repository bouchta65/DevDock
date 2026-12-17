import { useState, useEffect } from "react";
import { Pause, Play } from "lucide-react";
import { Card } from "../components/UI";
import { useWorkspace } from "../services/workspace";
export function Timer({ hidden }: { hidden: boolean }) {
  const { db, save, notify } = useWorkspace();
  const [now, set] = useState(Date.now());
  useEffect(() => {
    if (!db.end) return;
    const id = setInterval(() => set(Date.now()), 500);
    return () => clearInterval(id);
  }, [db.end]);
  const left = db.end
    ? Math.max(0, Math.ceil((db.end - now) / 1000))
    : db.seconds;
  useEffect(() => {
    if (left === 0) {
      save((d) => ({
        ...d,
        end: null,
        seconds: d.duration * 60,
        sessions: d.sessions + 1,
      }));
      notify("Focus session complete!");
    }
  }, [left]);
  if (hidden) return null;
  return (
    <Card title="Focus timer">
      <div className="head">
        <div>
          <div className="clock">
            {[Math.floor(left / 60), left % 60]
              .map((x) => String(x).padStart(2, "0"))
              .join(":")}
          </div>
          <small>{db.sessions} sessions completed</small>
        </div>
        <button
          className="round"
          aria-label={db.end ? "Pause" : "Start focus"}
          onClick={() => {
            set(Date.now());
            save((d) => ({
              ...d,
              end: d.end ? null : Date.now() + left * 1000,
              seconds: left,
            }));
          }}
        >
          {db.end ? <Pause /> : <Play />}
        </button>
      </div>
      {(db.end || left !== db.duration * 60) && (
        <button
          className="link"
          onClick={() =>
            save((d) => ({ ...d, end: null, seconds: d.duration * 60 }))
          }
        >
          Reset
        </button>
      )}
    </Card>
  );
}
