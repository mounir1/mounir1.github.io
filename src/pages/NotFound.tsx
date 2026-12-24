import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, FolderOpen, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { markAppPainted } from "@/lib/app-painted";
import { setNoindex } from "@/lib/page-meta";

const NotFound = () => {
  useEffect(() => markAppPainted(), []);
  useEffect(() => {
    const prev = document.title;
    document.title = "Page not found — Mounir Abderrahmani";
    const restoreRobots = setNoindex();
    return () => {
      document.title = prev;
      restoreRobots();
    };
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 text-foreground">
      <div className="max-w-md text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">404</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight">This page does not exist</h1>
        <p className="mt-3 text-muted-foreground">The link may be old or mistyped. These are a good place to start:</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link to="/"><ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" /> Home</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/#projects"><FolderOpen className="mr-2 h-4 w-4" aria-hidden="true" /> Projects</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/#book"><CalendarClock className="mr-2 h-4 w-4" aria-hidden="true" /> Book a call</Link>
          </Button>
        </div>
      </div>
    </main>
  );
};

export default NotFound;
