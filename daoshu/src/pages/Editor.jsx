import { useState, createContext } from "react";
import LayoutContextProvider from "../context/LayoutContext";
import TransformContextProvider from "../context/TransformContext";
import TablesContextProvider from "../context/DiagramContext";
import UndoRedoContextProvider from "../context/UndoRedoContext";
import SelectContextProvider from "../context/SelectContext";
import AreasContextProvider from "../context/AreasContext";
import NotesContextProvider from "../context/NotesContext";
import TypesContextProvider from "../context/TypesContext";
import TasksContextProvider from "../context/TasksContext";
import SaveStateContextProvider from "../context/SaveStateContext";
import EnumsContextProvider from "../context/EnumsContext";
import WorkSpace from "../components/Workspace";
import { useThemedPage } from "../hooks";
import DesktopLayout from "../components/Layout/DesktopLayout";

export const DatabaseModalContext = createContext({
  openConnectDatabase: () => {},
});

export default function Editor() {
  useThemedPage();
  const [triggerConnectDatabase, setTriggerConnectDatabase] = useState(0);

  const openConnectDatabase = () => {
    setTriggerConnectDatabase(prev => prev + 1);
  };

  return (
    <DatabaseModalContext.Provider value={{ openConnectDatabase, triggerConnectDatabase }}>
      <LayoutContextProvider>
        <TransformContextProvider>
          <UndoRedoContextProvider>
            <SelectContextProvider>
              <TasksContextProvider>
                <AreasContextProvider>
                  <NotesContextProvider>
                    <TypesContextProvider>
                      <EnumsContextProvider>
                        <TablesContextProvider>
                          <SaveStateContextProvider>
                            <DesktopLayout onOpenConnectDatabase={openConnectDatabase}>
                              <WorkSpace />
                            </DesktopLayout>
                          </SaveStateContextProvider>
                        </TablesContextProvider>
                      </EnumsContextProvider>
                    </TypesContextProvider>
                  </NotesContextProvider>
                </AreasContextProvider>
              </TasksContextProvider>
            </SelectContextProvider>
          </UndoRedoContextProvider>
        </TransformContextProvider>
      </LayoutContextProvider>
    </DatabaseModalContext.Provider>
  );
}
