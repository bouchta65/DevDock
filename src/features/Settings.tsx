import { workspace } from "../../shared/schema";
import { Card } from "../components/UI";
import { useWorkspace } from "../services/workspace";
import { message } from "../services/api";
export function Settings() {
  const { db, save, notify } = useWorkspace();
  return (
    <>
      <Card title="Preferences">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget),
              name = String(fields.get("name")),
              duration = Number(fields.get("duration"));
            if (
              await save((d) => ({
                ...d,
                name,
                duration,
                seconds: duration === d.duration ? d.seconds : duration * 60,
                end: duration === d.duration ? d.end : null,
              }))
            )
              notify("Preferences saved");
          }}
        >
          <label>Display name</label>
          <input name="name" required maxLength={200} defaultValue={db.name} />
          <label>Focus duration in minutes</label>
          <input
            type="number"
            name="duration"
            required
            min={1}
            max={120}
            defaultValue={db.duration}
          />
          <button className="primary">Save</button>
        </form>
      </Card>
      <Card title="Workspace backup">
        <p>Backups contain your local paths, notes and code in plain text.</p>
        <button
          onClick={() => {
            const a = document.createElement("a");
            a.href = URL.createObjectURL(
              new Blob([JSON.stringify(db, null, 2)], {
                type: "application/json",
              }),
            );
            a.download = "devdock-backup.json";
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          }}
        >
          Export JSON
        </button>
        <p>Restore from a backup</p>
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              const next = workspace.parse(JSON.parse(await file.text()));
              if (
                confirm("Replace this workspace with the selected backup?") &&
                (await save(() => next))
              )
                location.reload();
            } catch (error) {
              notify(message(error));
            }
          }}
        />
      </Card>
    </>
  );
}
