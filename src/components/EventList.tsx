import { db } from "@/lib/db";
import { events } from "@/lib/schema";
import { and, gte, lte } from "drizzle-orm";

const EventList = async ({ dateParam }: { dateParam: string | undefined }) => {
  const date = dateParam ? new Date(dateParam) : new Date();

  const data = await db
    .select()
    .from(events)
    .where(
      and(
        gte(events.startTime, new Date(date.setHours(0, 0, 0, 0))),
        lte(events.startTime, new Date(date.setHours(23, 59, 59, 999)))
      )
    );

  return data.map((event) => (
    <div
      className="p-5 rounded-md border-2 border-gray-100 border-t-4 odd:border-t-lamaSky even:border-t-lamaPurple"
      key={event.id}
    >
      <div className="flex items-center justify-between">
        <h1 className="font-semibold text-gray-600">{event.title}</h1>
        <span className="text-gray-300 text-xs">
          {event.startTime
            ? new Date(event.startTime).toLocaleTimeString("en-UK", {
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
              })
            : "No time"}
        </span>
      </div>
      <p className="mt-2 text-gray-400 text-sm">{event.description}</p>
    </div>
  ));
};

export default EventList;
