// Public API of the list-edit feature: the editor of the lists (ranks, specialties, medical kinds…) and the table that says
// which page of «Καταστάσεις» holds which list.
export { ListEditor, type ListEditorProps } from './ui/ListEditor';
export {
  INNER_PARAM,
  KIND_LISTS,
  LISTS_TAB,
  MOVED_LISTS,
  kindListsOf,
  openTabs,
  SETTINGS_LISTS,
  kindOfList,
  listsRoute,
  type ListKind,
} from './model/kindLists';
