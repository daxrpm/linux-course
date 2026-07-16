import { Component, ReactNode } from "react";

/** Aísla fallos (p.ej. WebGL no disponible) para que nunca tumben la app. */
export default class ErrorBoundary extends Component<
  { children: ReactNode; fallback?: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    // silencioso: el fondo de respaldo ya cubre visualmente
    console.warn("[ErrorBoundary] componente aislado falló:", err);
  }
  render() {
    if (this.state.failed) return this.props.fallback ?? null;
    return this.props.children;
  }
}
