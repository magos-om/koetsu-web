import './globals.css';

export const metadata = {
  title: '校閲AI',
  robots: {index: false, follow: false},
};
export default function Layout({ children }) {
  return <html lang="ja"><body>{children}</body></html>;
}
