self.onmessage = ({ data: [text, pattern] }) => {
  try {
    self.postMessage(
      (text.match(new RegExp(pattern, "g")) || ["No matches"]).join("\n"),
    );
  } catch (e) {
    self.postMessage(String(e));
  }
};
