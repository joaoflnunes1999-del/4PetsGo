import { createContext, useContext } from 'react';

/** Height the floating tab bar covers at the bottom of a tab screen (0 outside the tabs). */
export const TabBarSpaceContext = createContext(0);

export const useTabBarSpace = () => useContext(TabBarSpaceContext);
