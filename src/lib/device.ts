export type DeviceFilter = "all" | "pc" | "mo";

export const DEVICE_FILTERS: Array<{
  id: DeviceFilter;
  label: string;
  description: string;
}> = [
  { id: "all", label: "전체", description: "PC + 모바일" },
  { id: "pc", label: "PC", description: "PC 검색" },
  { id: "mo", label: "모바일", description: "모바일 검색" },
];

export function isDeviceFilter(value: string | null): value is DeviceFilter {
  return value === "all" || value === "pc" || value === "mo";
}

/** 검색어 트렌드 API device 값. 전체는 파라미터 생략 */
export function toApiDevice(device: DeviceFilter): "pc" | "mo" | undefined {
  if (device === "all") return undefined;
  return device;
}
