import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api.js";

/** Writes the reader's edition for today and opens it. There is one a day, so later clicks reopen it. */
export default function WriteTodayButton() {
  const navigate = useNavigate();
  const [status, setStatus] = useState(null); // null | "writing" | error message

  const write = async () => {
    setStatus("writing");
    try {
      const { slug } = await api.writeToday();
      navigate(`/edition/${slug}`);
    } catch (err) {
      setStatus(err.message);
    }
  };

  return (
    <div>
      <button className="btn-primary" onClick={write} disabled={status === "writing"}>
        {status === "writing" ? "The editor is writing…" : "Read today's edition now"}
      </button>
      <p className="kicker mt-3" role="status">
        {status === "writing" ? "Usually under half a minute" : status}
      </p>
    </div>
  );
}
