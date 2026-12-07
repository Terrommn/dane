import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type Schemas } from "../../lib/api";
import { unwrap } from "../../lib/errors";
export type MorningRoutine = Schemas["MorningRoutine"];
export type RoutineItem = Schemas["RoutineItem"];
export function useMorningRoutine() {
  return useQuery({
    queryKey: ["morning-routine"],
    queryFn: async () => unwrap(await api.GET("/morning-routine")),
  });
}
export function useRoutineMutations() {
  const qc = useQueryClient();
  const saved = (data: MorningRoutine) => {
    qc.setQueryData(["morning-routine"], data);
    void qc.invalidateQueries({ queryKey: ["habits"] });
    void qc.invalidateQueries({ queryKey: ["day"] });
  };
  const update = useMutation({
    mutationFn: async (body: Schemas["RoutineBody"]) => unwrap(await api.PUT("/morning-routine", { body })),
    onSuccess: saved,
  });
  const apply = useMutation({
    mutationFn: async (key: string) =>
      unwrap(
        await api.POST("/morning-routine/templates/{key}", {
          params: { path: { key } },
          body: { version: 0 },
        }),
      ),
    onSuccess: saved,
  });
  return { update, apply };
}
