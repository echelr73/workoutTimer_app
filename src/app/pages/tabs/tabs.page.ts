import { Component } from '@angular/core';
import { STAFF_ROLES } from 'src/app/models/user-profile';
import { AuthService } from 'src/app/services/auth.service';

@Component({
  selector: 'app-tabs',
  templateUrl: 'tabs.page.html',
  styleUrls: ['tabs.page.scss'],
  standalone: false,
})
export class TabsPage {

  /** La tabla de progreso solo se muestra a dueños e instructores. */
  public readonly canSeeProgress$ = this.authService.hasAnyRole$(STAFF_ROLES);

  constructor(private authService: AuthService) {}

}
