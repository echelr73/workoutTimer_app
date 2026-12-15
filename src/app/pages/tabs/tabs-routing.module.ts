import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { TabsPage } from './tabs.page';
import { roleGuard } from 'src/app/guards/role.guard';
import { STAFF_ROLES } from 'src/app/models/user-profile';

const routes: Routes = [
  {
    path: 'tabs',
    component: TabsPage,
    // Temporizadores, configuración y progreso: solo dueños, instructores y temporales vigentes.
    canActivate: [roleGuard],
    data: { roles: STAFF_ROLES },
    children: [
      {
        path: 'tab1',
        loadChildren: () => import('../settings/tab1/tab1.module').then(m => m.Tab1PageModule)
      },
      {
        path: 'tab2',
        loadChildren: () => import('../structures/tab2/tab2.module').then(m => m.Tab2PageModule)
      },
      {
        path: 'tab3',
        loadChildren: () => import('../progressTable/tab3/tab3.module').then(m => m.Tab3PageModule)
      },
      {
        path: '',
        redirectTo: '/tabs/tab2',
        pathMatch: 'full'
      }
    ]
  },
  {
    path: '',
    redirectTo: '/tabs/tab2',
    pathMatch: 'full'
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
})
export class TabsPageRoutingModule {}
