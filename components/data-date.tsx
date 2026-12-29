import { formatDate } from "@/lib/format";

export function DataDate({ date }: { date: string | null }) {
  return (
    <p className="text-sm text-ink-soft">
      {date ? (
        <>
          Data per <time dateTime={date}>{formatDate(date)}</time>, harga penutupan.
        </>
      ) : (
        "Belum ada data harga."
      )}
    </p>
  );
}
