"use client";

interface CleoMascotProps {
  size?: "sm" | "lg";
  mood?: "idle" | "thinking";
  className?: string;
}

export function CleoMascot({
  size = "lg",
  mood = "idle",
  className = "",
}: CleoMascotProps) {
  const dimensions = size === "lg" ? "h-[68px] w-[68px]" : "h-9 w-9";
  const radius = size === "lg" ? "rounded-[20px]" : "rounded-[12px]";

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center bg-cleo-tint ${dimensions} ${radius} ${
        mood === "thinking" ? "cleo-mascot-thinking" : ""
      } ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 68 68"
        fill="none"
        className="h-full w-full"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Antenna stem & tip */}
        <path
          d="M34 11V17"
          stroke="#3B82F6"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="34" cy="11" r="3" fill="#3B82F6" />

        {/* Rounded blue body */}
        <rect x="14" y="18" width="40" height="36" rx="18" fill="#3B82F6" />

        {/* Eyes */}
        <g className="cleo-eye-blink">
          <circle cx="26.5" cy="33.5" r="4.5" fill="#FFFFFF" />
          <circle cx="27" cy="34" r="2" fill="#0F172A" />
          <circle cx="41.5" cy="33.5" r="4.5" fill="#FFFFFF" />
          <circle cx="42" cy="34" r="2" fill="#0F172A" />
        </g>

        {/* Friendly smile */}
        <path
          d="M28 43C30 46 38 46 40 43"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
