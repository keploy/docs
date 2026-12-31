import React, {useEffect, useState} from "react";
import Link from "@docusaurus/Link";
import useBaseUrl from "@docusaurus/useBaseUrl";
import {LuRocket} from "react-icons/lu";

const SECONDS = 10;

export default function NotFoundContent() {
  const home = useBaseUrl("/");
  const [left, setLeft] = useState(SECONDS);

  // Count down once a second, then send the visitor to the docs home.
  useEffect(() => {
    if (left <= 0) {
      window.location.replace(home);
      return undefined;
    }
    const id = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(id);
  }, [left, home]);

  return (
    <main className="kd-404">
      <div className="kd-404__glow" aria-hidden="true" />
      <p className="kd-404__code" aria-hidden="true">
        404
      </p>
      <h1 className="kd-404__title">Page Not Found</h1>
      <p className="kd-404__text">
        Oops! The page you're looking for doesn't exist or has been moved.
      </p>
      <Link className="kd-404__button" to={home}>
        <LuRocket aria-hidden="true" />
        Back to docs home
      </Link>
      <p className="kd-404__timer" role="timer" aria-live="off">
        Taking you to the docs home in <strong>{left}</strong>{" "}
        {left === 1 ? "second" : "seconds"}
      </p>
    </main>
  );
}
