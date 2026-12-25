import React from "react";

// Decorative currency flags drawn as SVG.
export function Flag({ code }) {
  return (
    <svg className="flag" viewBox="0 0 30 30" aria-hidden="true">
      {code === "UGX" ? (
        <>
          {[
            "#161616",
            "#ffd526",
            "#db2626",
            "#161616",
            "#ffd526",
            "#db2626",
          ].map((color, i) => (
            <rect key={i} y={i * 5} height="5" width="30" fill={color} />
          ))}
          <circle cx="15" cy="15" r="5" fill="white" />
          <path d="M15 18v-5l-2-1 4 1-1 3-3-1" stroke="#262626" />
        </>
      ) : code === "USD" ? (
        <>
          <rect width="30" height="30" fill="white" />
          {Array.from({ length: 7 }, (_, i) => (
            <rect key={i} width="30" height="2.35" y={i * 4.6} fill="#d7444a" />
          ))}
          <rect width="15" height="16" fill="#284980" />
          {Array.from({ length: 20 }, (_, i) => (
            <circle
              key={i}
              cx={2 + (i % 4) * 3.5}
              cy={2 + Math.floor(i / 4) * 3}
              r=".7"
              fill="white"
            />
          ))}
        </>
      ) : code === "EUR" ? (
        <>
          <rect width="30" height="30" fill="#1944a4" />
          {Array.from({ length: 12 }, (_, i) => (
            <circle
              key={i}
              cx="15"
              cy="6"
              r="1.1"
              transform={"rotate(" + i * 30 + " 15 15)"}
              fill="gold"
            />
          ))}
        </>
      ) : code === "GBP" ? (
        <>
          <rect width="30" height="30" fill="#183575" />
          {["white", "#d32b42"].map((c, i) => (
            <g key={c} stroke={c}>
              <path d="M0 4L30 26M0 26L30 4" strokeWidth={i ? 2 : 5} />
              <path d="M15 0V30M0 15H30" strokeWidth={i ? 5 : 9} />
            </g>
          ))}
        </>
      ) : (
        <>
          <rect width="30" height="10" fill="#13864b" />
          <rect y="10" width="30" height="10" fill="white" />
          <rect y="20" width="30" height="10" />
          <rect width="10" height="30" fill="#dc283b" />
        </>
      )}
    </svg>
  );
}
