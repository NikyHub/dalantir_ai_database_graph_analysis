import { createContext, useCallback, useState, useEffect } from "react";

export const TransformContext = createContext(null);

export default function TransformContextProvider({ children }) {
  const [transform, setTransformInternal] = useState(() => {
    const saved = localStorage.getItem("daoshu_ai_transform");
    return saved ? JSON.parse(saved) : { zoom: 1, pan: { x: 0, y: 0 } };
  });

  useEffect(() => {
    localStorage.setItem("daoshu_ai_transform", JSON.stringify(transform));
  }, [transform]);

  /**
   * 设置画布变换状态（缩放和平移）
   */
  const setTransform = useCallback(
    (actionOrValue) => {
      const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
      const findFirstNumber = (...values) =>
        values.find((value) => typeof value === "number" && !isNaN(value));

      setTransformInternal((prev) => {
        let nextValue = actionOrValue;
        if (typeof actionOrValue === "function") {
          nextValue = actionOrValue(prev);
        }

        return {
          zoom: clamp(
            findFirstNumber(nextValue.zoom, prev.zoom, 1),
            0.02,
            5,
          ),
          pan: {
            x: findFirstNumber(nextValue.pan?.x, prev.pan?.x, 0),
            y: findFirstNumber(nextValue.pan?.y, prev.pan?.y, 0),
          },
        };
      });
    },
    [setTransformInternal],
  );

  return (
    <TransformContext.Provider value={{ transform, setTransform }}>
      {children}
    </TransformContext.Provider>
  );
}
