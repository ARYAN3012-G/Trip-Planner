import type { Metadata } from "next";
import MyTrips from "@/components/trips/MyTrips";

export const metadata: Metadata = { title: "My trips" };

export default function TripsPage() {
  return <MyTrips />;
}
