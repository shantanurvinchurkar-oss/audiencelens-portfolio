"use client";

import { createContext, useContext } from "react";

/** Whether report widgets show their editing controls. Set from the top bar's Edit button. */
export const EditModeContext = createContext<{ editMode: boolean; setEditMode: (v: boolean) => void }>({
  editMode: false,
  setEditMode: () => {},
});

export const useEditMode = () => useContext(EditModeContext);
