const paths = [
  "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  "M2 12h5l3-9 4 18 3-9h5",
  "M3 3h18v7H3zM3 14h18v7H3zM6 6.5h2M6 17.5h2",
  "M5 10a7 7 0 0 1 14 0v4l2 3H3l2-3zM10 20q2 3 4 0",
  "M20 10a8 8 0 1 0-1 7M20 4v6h-6",
  "M4 10a8 8 0 1 1 1 7M4 4v6h6",
  "M6 4l13 8-13 8z",
  "M3 7h18M3 17h18M8 4v6M16 14v6",
  "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 7v5l3 2",
  "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M8 12l3 3 5-6",
  "M4 18a9 9 0 1 1 16 0zM12 14l4-6",
  "M6 6h12v12H6zM9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4M18 9h4m-4 6h4M10 10h4v4h-4z",
  "M12 3L2 20h20zM12 9v4m0 3v.2",
  "M3 4h18v16H3zM3 10h18M10 10v10",
];
export function Icon({ n }: { n: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[n]} />
    </svg>
  );
}
