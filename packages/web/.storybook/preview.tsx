import type { Preview } from "@storybook/react-vite";
import { addCollection } from "@iconify/react";
import heroicons from "@iconify-json/heroicons/icons.json";
import { QueryClient, QueryClientProvider, type QueryKey } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { installOfflineFetch, setApiStubs, type ApiStubs } from "../src/storybook/offline";
import "../src/index.css";

// The app loads icons from the Iconify API. Stories read them from the
// installed set instead, so they render with no network.
addCollection(heroicons);
installOfflineFetch();
// index.html sets this on <html>.
document.documentElement.classList.add("dark");

/** What a story may set under `parameters`. */
export interface StoryParameters {
  /** The route the story renders at. A chain prefix sets the active chain. */
  route?: string;
  /** Answers for the requests the component makes. */
  api?: ApiStubs;
  /** Query results placed in the cache before the first render. */
  queryData?: [QueryKey, unknown][];
}

/** The app's providers and page padding around one story. */
function StoryFrame({ parameters, story }: { parameters: StoryParameters; story: ReactNode }) {
  const { route = "/", api, queryData = [] } = parameters;
  setApiStubs(api);
  // A new client for each story: no persistence, no retries, no shared cache.
  const [client] = useState(() => {
    const fresh = new QueryClient({
      defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
    });
    queryData.forEach(([key, data]) => fresh.setQueryData(key, data));
    return fresh;
  });
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        {/* The app's page padding, so a card sits where it does in the app. */}
        <div className="p-2 md:p-4">{story}</div>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const preview: Preview = {
  parameters: {
    layout: "fullscreen",
    viewport: {
      options: {
        phone: { name: "Phone 375", styles: { width: "375px", height: "812px" }, type: "mobile" },
        desktop: { name: "Desktop 1440", styles: { width: "1440px", height: "900px" }, type: "desktop" },
      },
    },
  },
  decorators: [(Story, context) => <StoryFrame parameters={context.parameters} story={<Story />} />],
};

export default preview;
