import EntriesTable from "./EntriesTable"
import { mockEntries } from "./mockData"
import "./App.css"

function App() {
  return (
    <div className="app">
      <h1>ReturnGift 🎁</h1>
      <p>Every gift your family received, searchable.</p>
      <EntriesTable entries={mockEntries} />
    </div>
  )
}

export default App