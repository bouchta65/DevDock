import { createRoot } from "react-dom/client";
import { Provider } from "./services/workspace";
import App from "./App";
import { Web } from "./Web";
import { Account } from "./features/Account";
import { begin } from "./services/api";
import "./styles.css";
const root = createRoot(document.getElementById("root")!);
begin()
  .then((mode) =>
    root.render(
      mode === "login" ? (
        <Account />
      ) : (
        <Provider>{mode === "web" ? <Web /> : <App />}</Provider>
      ),
    ),
  )
  .catch(() =>
    root.render(
      <main>
        Connection failed.{" "}
        <button onClick={() => location.reload()}>Retry</button>
      </main>,
    ),
  );
