import { createContext } from "react";
import type { RecordData } from "../services/api";
export type FormField = {
  name: string;
  label: string;
  type?: string;
  value?: string | number;
  options?: { value: string; label: string }[];
  required?: boolean;
  min?: number;
  max?: number;
  help?: string;
};
export type FormSpec = {
  title: string;
  description?: string;
  fields: FormField[];
  submitLabel?: string;
  submit: (values: RecordData) => Promise<unknown>;
};
export const AppContext = createContext<{
  user: RecordData;
  revision: number;
  reload: () => void;
  logout: () => void;
  mutate: (path: string, body?: unknown, method?: string) => Promise<boolean>;
  form: (spec: FormSpec) => void;
  toast: (message: string, error?: boolean) => void;
}>({
  user: {},
  revision: 0,
  reload: () => {},
  logout: () => {},
  mutate: async () => false,
  form: () => {},
  toast: () => {},
});
