interface DuhookMarkProps {
  size?: number;
  className?: string;
}

export default function DuhookMark({
  size = 28,
  className = "",
}: DuhookMarkProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <line
        x1="30"
        y1="32"
        x2="47"
        y2="32"
        stroke="#10B981"
        strokeWidth="3.5"
        strokeLinecap="butt"
      />
      <path
        d="M18 17.5H30C39.3888 17.5 47 23.9919 47 32C47 40.0081 39.3888 46.5 30 46.5H18V17.5Z"
        stroke="#FCFDFF"
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <circle cx="30" cy="32" r="5" fill="#10B981" />
    </svg>
  );
}
