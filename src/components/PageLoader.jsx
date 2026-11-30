import { Spinner } from "@/components/ui/spinner"

export default function PageLoader({ label = "Loading..." }) {
  return (
    <div className="flex min-h-[50vh] w-full flex-col items-center justify-center gap-3 p-8">
      <Spinner className="size-8 text-primary" />
      <span className="text-sm font-medium text-muted-foreground animate-pulse">
        {label}
      </span>
    </div>
  )
}
