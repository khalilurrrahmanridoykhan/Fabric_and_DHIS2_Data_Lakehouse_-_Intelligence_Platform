"use client";

import dynamic from "next/dynamic";

const DistrictMap = dynamic(() => import("@/components/DistrictMap"), {
  ssr: false,
  loading: () => <p className="text-sm text-text-secondary">Loading map…</p>,
});

export default DistrictMap;
