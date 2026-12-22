import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/** A new page starts at the top. Back and forward keep the reader's place. */
export default function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const how = useNavigationType();

  useEffect(() => {
    if (how !== "POP" && !hash) window.scrollTo(0, 0);
  }, [pathname, hash, how]);

  return null;
}
